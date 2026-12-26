import { errorData } from '@/shared/api/api-error';
import { baseApi } from '@/shared/api/base-api';
import type { AppDispatch } from '@/shared/store/store';
import type { ProfileValues } from './schema';

export type Profile = {
  username: string;
  name: string;
  bio: string;
  // with http or https, '' for none
  website: string;
  // a link that works for 15 minutes
  avatar: string | null;
  posts: number;
  followers: number;
  following: number;
  // only approved followers see the posts, the Stories and the lists
  isPrivate: boolean;
  // whether I follow this person
  followed: boolean;
  // whether I have asked to and wait for the answer
  requested: boolean;
  mine: boolean;
  // whether I have something to watch here
  hasStories: boolean;
};

// The profile shows only who it is and the numbers.
export const isClosed = ({ isPrivate, mine, followed }: Profile) => isPrivate && !mine && !followed;

// the link to the small first photo works for 15 minutes, `photos` is how many there are; a Reel has its cover there
// `alt` is what the author wrote about the first photo, '' if nothing
export type GridPost = { id: string; photo: string; alt: string; photos: number; isVideo: boolean };
type GridPart = { posts: GridPost[]; next: string | null };

export type Person = Pick<Profile, 'username' | 'name' | 'avatar'>;
export type FollowState = Partial<Pick<Profile, 'followed' | 'requested' | 'isPrivate'>>;

// the state is not in the answer: it is set here when the person is followed from the list
export type RecommendedPerson = Person & FollowState;

export type Side = 'followers' | 'following';
type PeoplePart = { people: Person[]; next: string | null };
// `count` is how many wait in all
type RequestsPart = PeoplePart & { count: number };
const address = (username: string) => `profiles/${encodeURIComponent(username)}`;

// my own profile is asked for without a username on /profile
const shownAs = (profile: Profile) => (profile.mine ? [undefined, profile.username] : [profile.username]);

// The answer to a change is the new profile: it is shown at once. The error is shown where the change was made.
export const profileApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getProfile: build.query<Profile, string | undefined>({
      query: (username) => (username ? address(username) : 'profiles'),
      providesTags: ['Profile'],
    }),
    getGrid: build.infiniteQuery<GridPart, string, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ queryArg, pageParam }) =>
        `${address(queryArg)}/posts${pageParam ? `?after=${encodeURIComponent(pageParam)}` : ''}`,
    }),
        getPeople: build.infiniteQuery<PeoplePart, { username: string; side: Side }, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ queryArg: { username, side }, pageParam }) =>
        `${address(username)}/${side}${pageParam ? `?after=${encodeURIComponent(pageParam)}` : ''}`,
    }),
    // popular people I do not follow; every opening of Home asks anew
    getRecommendations: build.query<RecommendedPerson[], void>({
      query: () => 'recommendations',
      transformResponse: ({ people }: { people: RecommendedPerson[] }) => people,
      keepUnusedDataFor: 0,
    }),
    // those who wait for my answer; every opening of «Notifications» asks anew
    getFollowRequests: build.infiniteQuery<RequestsPart, void, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ pageParam }) => `follow-requests${pageParam ? `?after=${encodeURIComponent(pageParam)}` : ''}`,
      keepUnusedDataFor: 0,
    }),
    answerRequest: build.mutation<null, { username: string; approve: boolean }>({
      query: ({ username, approve }) => ({ url: `follow-requests/${encodeURIComponent(username)}`, method: approve ? 'PUT' : 'DELETE' }),
      invalidatesTags: (_, error, { approve }) => (approve && !error ? ['Profile'] : []),
      onQueryStarted: ({ username }, { dispatch, queryFulfilled }) => {
        const hide = () => dispatch(hideRequest(username));
        // a request that was taken back leaves the list too
        queryFulfilled.then(hide, ({ error }) => errorData(error).code === 'not_found' && hide());
      },
    }),
    removeFollower: build.mutation<null, { owner: string; username: string }>({
      query: ({ username }) => ({ url: `followers/${encodeURIComponent(username)}`, method: 'DELETE' }),
      invalidatesTags: (_, error) => (error ? [] : ['Profile']),
      onQueryStarted: ({ owner, username }, { dispatch, queryFulfilled }) => {
        const hide = () => dispatch(hideFollower(owner, username));
        queryFulfilled.then(hide, () => {});
      },
    }),
    updateProfile: build.mutation<Profile, Partial<ProfileValues & Pick<Profile, 'isPrivate'>>>({
      query: (body) => ({ url: 'profiles', method: 'PATCH', body }),
      onQueryStarted: (_, { dispatch, queryFulfilled }) => {
        queryFulfilled.then(({ data }) => dispatch(showProfile(data)), () => {});
      },
    }),
    changeAvatar: build.mutation<Profile, Blob>({
      query: (photo) => ({ url: 'avatar', method: 'PUT', body: photo, timeout: 60_000 }),
      onQueryStarted: (_, { dispatch, queryFulfilled }) => {
        queryFulfilled.then(({ data }) => dispatch(showProfile(data)), () => {});
      },
    }),
    follow: build.mutation<Profile, { username: string; follow: boolean }>({
      query: ({ username, follow }) => ({ url: `${address(username)}/follow`, method: follow ? 'PUT' : 'DELETE' }),
      onQueryStarted: ({ username }, { dispatch, queryFulfilled }) => {
        queryFulfilled.then(
          ({ data }) => {
            dispatch(profileApi.util.updateQueryData('getProfile', username, () => data));
            dispatch(
              profileApi.util.updateQueryData('getRecommendations', undefined, (people) => {
                const person = people.find((one) => one.username === username);
                const { followed, requested, isPrivate } = data;
                if (person) Object.assign(person, { followed, requested, isPrivate });
              }),
            );
          },
          () => {},
        );
      },
    }),
  }),
});

const showProfile = (profile: Profile) => (dispatch: AppDispatch) =>
  shownAs(profile).forEach((username) => dispatch(profileApi.util.updateQueryData('getProfile', username, () => profile)));

const hideRequest = (username: string) =>
  profileApi.util.updateQueryData('getFollowRequests', undefined, ({ pages }) => {
    for (const part of pages) {
      part.people = part.people.filter((person) => person.username !== username);
      part.count -= 1;
    }
  });

const hideFollower = (owner: string, username: string) =>
  profileApi.util.updateQueryData('getPeople', { username: owner, side: 'followers' }, ({ pages }) => {
    for (const part of pages) part.people = part.people.filter((person) => person.username !== username);
  });

export const {
  useGetProfileQuery,
  useGetGridInfiniteQuery,
  useGetPeopleInfiniteQuery,
  useGetRecommendationsQuery,
  useUpdateProfileMutation,
  useChangeAvatarMutation,
  useFollowMutation,
  useGetFollowRequestsInfiniteQuery,
  useAnswerRequestMutation,
  useRemoveFollowerMutation,
} = profileApi;

// A post of one's own was deleted above the profile: the grid and the number below lose it.
export const hideFromProfile = (username: string, id: string) => (dispatch: AppDispatch) => {
  dispatch(
    profileApi.util.updateQueryData('getGrid', username, ({ pages }) => {
      for (const part of pages) part.posts = part.posts.filter((post) => post.id !== id);
    }),
  );
  for (const name of [undefined, username]) {
    dispatch(
      profileApi.util.updateQueryData('getProfile', name, (profile) => {
        profile.posts -= 1;
      }),
    );
  }
};
