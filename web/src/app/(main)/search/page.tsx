import { Suspense } from 'react';
import { SearchScreen } from '@/features/search/components/search-screen';

export default function SearchPage() {
  return (
    // the text in the address is known only in the browser
    <Suspense>
      <SearchScreen />
    </Suspense>
  );
}
