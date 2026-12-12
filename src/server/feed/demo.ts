import { MemoryFeedStore } from './memory';
import { Feed } from './service';

const shared = globalThis as { yeyDemoFeed?: Feed };

/** Fără conturi, feed-ul arată doar postările demo; nimeni nu poate scrie. */
export const demoFeed = () =>
  (shared.yeyDemoFeed ??= new Feed(new MemoryFeedStore(), async () => [], async () => []));
