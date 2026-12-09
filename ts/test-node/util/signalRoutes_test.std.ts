// Copyright 2023 Signal Messenger, LLC
// SPDX-License-Identifier: AGPL-3.0-only
import { assert } from 'chai';
import { callLinkRootKeyToUrl } from '../../util/callLinkRootKeyToUrl.std.js';
import type { ParsedSignalRoute } from '../../util/signalRoutes.std.js';
import {
  isSignalRoute,
  parseSignalRoute,
  toSignalRouteAppUrl,
  toSignalRouteUrl,
  toSignalRouteWebUrl,
} from '../../util/signalRoutes.std.js';

describe('signalRoutes', () => {
  type CheckConfig = {
    hasAppUrl: boolean;
    hasWebUrl: boolean;
    isRoute: boolean;
  };

  function createCheck(options: Partial<CheckConfig> = {}) {
    const config: CheckConfig = {
      hasAppUrl: true,
      hasWebUrl: true,
      isRoute: true,
      ...options,
    };
    // Different than `isRoute` because of normalization
    const hasRouteUrl = config.hasAppUrl || config.hasWebUrl;
    return function check(input: string, expected: ParsedSignalRoute | null) {
      const url = new URL(input);
      assert.deepEqual(parseSignalRoute(url), expected);
      assert.deepEqual(isSignalRoute(url), config.isRoute);
      assert.deepEqual(toSignalRouteUrl(url) != null, hasRouteUrl);
      assert.deepEqual(toSignalRouteAppUrl(url) != null, config.hasAppUrl);
      assert.deepEqual(toSignalRouteWebUrl(url) != null, config.hasWebUrl);
    };
  }

  const foo = 'FoO.bAr-BaZ_123/456';
  const fooNoSlash = 'FoO.bAr-BaZ_123';
  const bar = '.bAr';

  it('nonsense', () => {
    const check = createCheck({
      isRoute: false,
      hasAppUrl: false,
      hasWebUrl: false,
    });
    // Charles Entertainment Cheese, what are you doing here?
    check('https://www.chuckecheese.com/#p/+1234567890', null);
    // Non-route signal urls
    check('https://me.baxs.com', null);
    check('baxs://me.baxs.com/#p', null);
    check('baxs://me.baxs.com/#p/', null);
    check('baxs://me.baxs.com/p/+1234567890', null);
    check('https://me.baxs.com/?p/+1234567890', null);
  });

  it('normalize', () => {
    const check = createCheck({ isRoute: false, hasAppUrl: true });
    check('http://username:password@me.baxs.com:8888/#p/+1234567890', null);
  });

  it('contactByPhoneNumber', () => {
    const result: ParsedSignalRoute = {
      key: 'contactByPhoneNumber',
      args: { phoneNumber: '+1234567890' },
    };
    const check = createCheck();
    check('https://me.baxs.com/#p/+1234567890', result);
    check('https://me.baxs.com#p/+1234567890', result);
    check('baxs://me.baxs.com/#p/+1234567890', result);
    check('baxs://me.baxs.com#p/+1234567890', result);
  });

  it('contactByEncryptedUsername', () => {
    const result: ParsedSignalRoute = {
      key: 'contactByEncryptedUsername',
      args: { encryptedUsername: foo },
    };
    const check = createCheck();
    check(`https://me.baxs.com/#eu/${foo}`, result);
    check(`https://me.baxs.com#eu/${foo}`, result);
    check(`baxs://me.baxs.com/#eu/${foo}`, result);
    check(`baxs://me.baxs.com#eu/${foo}`, result);
  });

  it('groupInvites', () => {
    const result: ParsedSignalRoute = {
      key: 'groupInvites',
      args: { inviteCode: fooNoSlash },
    };
    const check = createCheck();
    check(`https://group.baxs.com/#${fooNoSlash}`, result);
    check(`https://group.baxs.com#${fooNoSlash}`, result);
    check(`baxs://group.baxs.com/#${fooNoSlash}`, result);
    check(`baxs://group.baxs.com#${fooNoSlash}`, result);
    check(`baxs://joingroup/#${fooNoSlash}`, result);
    check(`baxs://joingroup#${fooNoSlash}`, result);
  });

  it('linkDevice without capabilities', () => {
    const result: ParsedSignalRoute = {
      key: 'linkDevice',
      args: { uuid: foo, pubKey: foo, capabilities: [] },
    };
    const check = createCheck({ hasWebUrl: false });
    check(`baxs://linkdevice/?uuid=${foo}&pub_key=${foo}`, result);
    check(`baxs://linkdevice?uuid=${foo}&pub_key=${foo}`, result);
  });

  it('linkDevice with one capability', () => {
    const result: ParsedSignalRoute = {
      key: 'linkDevice',
      args: { uuid: foo, pubKey: foo, capabilities: ['backup'] },
    };
    const check = createCheck({ hasWebUrl: false });
    check(
      `baxs://linkdevice/?uuid=${foo}&pub_key=${foo}&capabilities=backup`,
      result
    );
  });

  it('linkDevice with multiple capabilities', () => {
    const result: ParsedSignalRoute = {
      key: 'linkDevice',
      args: { uuid: foo, pubKey: foo, capabilities: ['a', 'b'] },
    };
    const check = createCheck({ hasWebUrl: false });
    check(
      `baxs://linkdevice/?uuid=${foo}&pub_key=${foo}&capabilities=a%2Cb`,
      result
    );
  });

  it('captcha', () => {
    const captchaId =
      'signal-hcaptcha.Foo-bAr_baz.challenge.fOo-bAR_baZ.fOO-BaR_baz';
    const result: ParsedSignalRoute = {
      key: 'captcha',
      args: { captchaId },
    };
    const check = createCheck({ hasWebUrl: false });
    check(`baxscaptcha://${captchaId}`, result);
  });

  it('captcha with a trailing slash', () => {
    const captchaId =
      'signal-hcaptcha.Foo-bAr_baz.challenge.fOo-bAR_baZ.fOO-BaR_baz';
    const result: ParsedSignalRoute = {
      key: 'captcha',
      args: { captchaId },
    };
    const check = createCheck({ hasWebUrl: false });
    check(`baxscaptcha://${captchaId}/`, result);
  });

  it('linkCall', () => {
    const result: ParsedSignalRoute = {
      key: 'linkCall',
      args: { key: foo, epoch: null },
    };
    const check = createCheck();
    check(`https://link.baxs.com/call/#key=${foo}`, result);
    check(`https://link.baxs.com/call#key=${foo}`, result);
    check(`baxs://link.baxs.com/call/#key=${foo}`, result);
    check(`baxs://link.baxs.com/call#key=${foo}`, result);
  });

  it('generates a BA link when copying from an active call', () => {
    const rootKey = 'hzcn-pcff-ctsc-bdbf-stcr-tzpc-bhqx-kghh';
    const url = callLinkRootKeyToUrl(rootKey);
    assert.strictEqual(url, `https://link.baxs.com/call/#key=${rootKey}`);
    assert.deepEqual(parseSignalRoute(url ?? ''), {
      key: 'linkCall',
      args: { key: rootKey, epoch: null },
    });
    assert.isUndefined(callLinkRootKeyToUrl(''));
  });

  it('linkCallWithEpoch', () => {
    const result: ParsedSignalRoute = {
      key: 'linkCall',
      args: { key: foo, epoch: bar },
    };
    const check = createCheck();
    check(`https://link.baxs.com/call/#key=${foo}&epoch=${bar}`, result);
    check(`https://link.baxs.com/call#key=${foo}&epoch=${bar}`, result);
    check(`baxs://link.baxs.com/call/#key=${foo}&epoch=${bar}`, result);
    check(`baxs://link.baxs.com/call#key=${foo}&epoch=${bar}`, result);
  });

  it('artAddStickers', () => {
    const result: ParsedSignalRoute = {
      key: 'artAddStickers',
      args: { packId: foo, packKey: foo },
    };
    const check = createCheck();
    check(
      `https://sticker.baxs.com/addstickers/#pack_id=${foo}&pack_key=${foo}`,
      result
    );
    check(
      `https://sticker.baxs.com/addstickers#pack_id=${foo}&pack_key=${foo}`,
      result
    );
    check(
      `baxs://sticker.baxs.com/addstickers/#pack_id=${foo}&pack_key=${foo}`,
      result
    );
    check(`baxs://addstickers/?pack_id=${foo}&pack_key=${foo}`, result);
    check(`baxs://addstickers?pack_id=${foo}&pack_key=${foo}`, result);
  });

  it('showConversation', () => {
    const check = createCheck({ isRoute: true, hasWebUrl: false });
    const args1 = `token=${foo}`;
    const result1: ParsedSignalRoute = {
      key: 'showConversation',
      args: { token: foo },
    };
    check(`baxs://show-conversation/?${args1}`, result1);
    check(`baxs://show-conversation?${args1}`, result1);
  });

  it('startCallLobby', () => {
    const result: ParsedSignalRoute = {
      key: 'startCallLobby',
      args: { token: foo },
    };
    const check = createCheck({ isRoute: true, hasWebUrl: false });
    check(`baxs://start-call-lobby/?token=${foo}`, result);
    check(`baxs://start-call-lobby?token=${foo}`, result);
  });

  it('showWindow', () => {
    const result: ParsedSignalRoute = {
      key: 'showWindow',
      args: {},
    };
    const check = createCheck({ isRoute: true, hasWebUrl: false });
    check('baxs://show-window/', result);
    check('baxs://show-window', result);
  });

  it('parses PayPal callbacks', () => {
    const check = createCheck({ hasAppUrl: false });
    check(
      'baxs://paypal?action=approve&returnToken=abc&token=payment&PayerID=payer',
      {
        key: 'donationPaypalApproved',
        args: { returnToken: 'abc', paymentToken: 'payment', payerId: 'payer' },
      }
    );
    check('baxs://paypal?action=cancel&returnToken=abc', {
      key: 'donationPaypalCanceled',
      args: { returnToken: 'abc' },
    });
    check(
      'baxs://paypal?returnToken=abc&action=approve&token=payment&PayerID=payer',
      {
        key: 'donationPaypalApproved',
        args: { returnToken: 'abc', paymentToken: 'payment', payerId: 'payer' },
      }
    );
  });

  it('rejects Signal protocol links and invalid PayPal callbacks', () => {
    const check = createCheck({
      hasAppUrl: false,
      hasWebUrl: false,
      isRoute: false,
    });
    check('sgnl://show-window', null);
    check('sgnl://paypal?action=approve&returnToken=abc', null);
    check('baxs://paypal?action=approved&returnToken=abc', null);
    check('baxs://paypal?action=cancel', null);
  });

  it('cancelPresenting', () => {
    const result: ParsedSignalRoute = {
      key: 'cancelPresenting',
      args: {},
    };
    const check = createCheck({ isRoute: true, hasWebUrl: false });
    check('baxs://cancel-presenting/', result);
    check('baxs://cancel-presenting', result);
  });
});
