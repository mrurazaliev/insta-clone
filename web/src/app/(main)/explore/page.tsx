import { redirect } from 'next/navigation';

// Explore stands under the field of the search since 032; old links still work.
export default function ExplorePage() {
  redirect('/search');
}
