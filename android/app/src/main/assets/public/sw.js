/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "registerSW.js",
    "revision": "1872c500de691dce40960bb85481de07"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "9aa43bece10a21ef1187df66c268171e"
  }, {
    "url": "pwa-512x512.png",
    "revision": "8278c9e4742988ee9175ff72f00a9498"
  }, {
    "url": "pwa-192x192.png",
    "revision": "80a44a100ff3eaa7b32054449392510f"
  }, {
    "url": "index.html",
    "revision": "57b79ea74fd9c8d11a25f4e6a385b3f2"
  }, {
    "url": "icon.svg",
    "revision": "3788d5f12a478f74d16358f7a4dbdb97"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "a4a59d283a208ec35951ae75f8688451"
  }, {
    "url": "assets/index-DR9IzYwX.js",
    "revision": null
  }, {
    "url": "assets/index-BpYRtiNN.css",
    "revision": null
  }, {
    "url": "assets/aistudio/image_ffc32836.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_f89e65f5.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_cad4377e.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_c8b5bec1.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_bbbade3d.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_b3a0e920.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_b11fc3d7.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_a9b0190d.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_a96097fd.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_a5e6e89f.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_a45b9daa.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_a104b4a8.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_9dc73e7f.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_9cc0c956.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_99b75f72.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_8bec1e50.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_8aecaa36.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_701c7d3f.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_6c046ce6.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_649a59ca.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_629c3329.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_5d5666e3.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_5bed2cea.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_456bf118.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_426a98d2.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_3ab1691d.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_2647a4d3.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_1c08a0ce.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_15a0f32e.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_10f14f11.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_0f1584f6.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_0274520e.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_FF5CF04A-8616-4469-8EED-841D27C9ED0D__1fe42cc4.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_FD67AF07-1B7F-4A77-A0F6-A2265B239643__23083b33.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_F884065F-700C-4DD7-9F24-0BFE69D6E306__fd660a41.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_F0AE0D65-8D7D-487C-8A37-05FB45CBE8E0__5a65466b.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_E3A61D3B-54C7-4E25-8C95-F8DC4DDAB072__2bf1d2df.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_DF1F5E23-1CE2-483A-991F-1DDC3DB60B26__b4b9340d.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_BADF0528-0FD9-4D06-8F37-6D5894CFB961__493db994.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_B1F333ED-B16F-4138-8C38-91A4E3865A75__5986455a.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_AE0B5CB1-64BF-4EDC-A1E8-A137A871F79D__a5902467.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_ACA8302D-7900-457F-9171-B25E480D47FB__d463874c.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_A720FACB-62F8-4E97-A378-E30761AD6D4E__893b02ce.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_9F38BFEE-47CD-49CF-917F-358D57BAA553__e170f178.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_9CAAFCDE-B52C-4295-800D-534D0B34F7CB__6d5856ab.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_9BD181AA-E0F6-4A80-B931-6D4A82A21E62__509758f0.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_99F356F1-7D34-4500-94A6-5F678AA33CA4__f8b8c9f7.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_8309F9DE-8729-4698-96B8-AC137060226A__c9d54131.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_731FB854-3CAA-48DE-A628-5B991D9949AA__fe1554b4.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_70A10323-898D-4DEF-ACD9-1C76F1C4382B__4ee3f2d9.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_6EF5A372-8B1B-4436-B5B5-8453BBC7F7F4__9e3603fa.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_6D54DDF0-B9DA-49F2-8AED-BF55AEB693A6__0e52bb06.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_6317EF2A-2C34-4B0D-90A0-0E5FF77C0997__db4fb074.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_53A5DC80-7B8F-440D-95EC-D006E8CC0F18__396b5742.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_457906D4-729F-4168-B6DF-23D92C4664AE__db88513c.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_433E5CE0-BA12-47ED-B56D-652CA7E45B70__212cff58.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_36E96338-5707-49AC-ACC1-5375DC67057D__10944b82.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_2DE0269B-6E5F-4C15-9610-6C70A2B4E593__afe6ba70.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_2C23D3E9-BD0B-4470-BC01-C1D3464B3184__8ce82511.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_2B4F33C8-90EB-440A-88E7-A227F13AF416__548d3fed.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_16E3DF18-F785-4AB4-98D0-1BA47B959737__cb717fab.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_14F45CC5-09F1-481D-A18C-628EC0D659E0__029bd45c.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_14812E5D-4AAF-4B70-ADFF-3D340813BCC8__783a34b6.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_0C6C2B26-E47C-4329-A913-62C7189B8ECE__054a40a7.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_05E897AF-2635-4DEC-96E8-5D5CB154D5AD__5e6104d1.png",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "a4a59d283a208ec35951ae75f8688451"
  }, {
    "url": "icon.svg",
    "revision": "3788d5f12a478f74d16358f7a4dbdb97"
  }, {
    "url": "pwa-192x192.png",
    "revision": "80a44a100ff3eaa7b32054449392510f"
  }, {
    "url": "pwa-512x512.png",
    "revision": "8278c9e4742988ee9175ff72f00a9498"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "9aa43bece10a21ef1187df66c268171e"
  }, {
    "url": "manifest.webmanifest",
    "revision": "9066ebac4ab62b9ef5f90ffa1303f637"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/^\/api\//]
  }));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
