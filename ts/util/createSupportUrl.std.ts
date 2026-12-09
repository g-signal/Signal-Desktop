// Copyright 2022 Signal Messenger, LLC
// SPDX-License-Identifier: AGPL-3.0-only

export type CreateSupportUrlOptionsType = Readonly<{
  locale: string;
  query?: Record<string, string>;
}>;

export function createSupportUrl({
  query = {},
}: CreateSupportUrlOptionsType): string {
  const url = new URL('https://ba-chat.com/');

  url.searchParams.set('desktop', '');

  for (const key of Object.keys(query)) {
    if (key === 'desktop') {
      continue;
    }
    url.searchParams.set(key, query[key]);
  }

  // Support page requires `?desktop&...` not `?desktop=&...`
  return url.toString().replace('desktop=', 'desktop');
}
