// Copyright 2024 Signal Messenger, LLC
// SPDX-License-Identifier: AGPL-3.0-only

import { linkCallRoute } from './signalRoutes.std.js';

export function callLinkRootKeyToUrl(rootKey: string): string | undefined {
  if (!rootKey) {
    return;
  }

  return linkCallRoute.toWebUrl({ key: rootKey, epoch: null }).toString();
}
