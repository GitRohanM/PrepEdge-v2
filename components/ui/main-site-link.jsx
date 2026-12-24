import Link from 'next/link';
import { DEMO, MAIN_SITE } from '@/lib/demo/mode';

/**
 * A link to a page that the demo doesn't have, such as Contact. There it leads straight to the main site. A normal
 * <Link> would try to load the page in the background, and the browser refuses that from another address.
 */
export const MainSiteLink = ({ href, ...props }) => DEMO ? <a href={MAIN_SITE + href} {...props} /> : <Link href={href} {...props} />;
