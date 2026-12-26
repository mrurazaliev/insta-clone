import { FollowRequests } from '@/features/profile/components/follow-requests';
import { SectionScreen } from '@/shared/ui/section-screen';

export default function NotificationsPage() {
  return (
    <FollowRequests>
      <SectionScreen section="notifications" />
    </FollowRequests>
  );
}
