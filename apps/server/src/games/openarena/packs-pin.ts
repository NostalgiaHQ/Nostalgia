// OpenArena 0.8.8's files as this version of Nostalgia Server downloads them: a release of our fork of its game code
// (github.com/NostalgiaHQ/Nostalgia-openarena, its packs/ folder), which makes the game's own packs small enough for a
// browser, with one for each map. They are under the GNU General Public License version 2 or later, and the release holds
// their sources too. Each file is checked by the size and SHA-256 here, which are the release's own index.json. Never
// delete a release a version of Nostalgia Server names.
import type { PinnedFile } from '../../main/engine-pin.ts'

export const OPENARENA_RELEASES = 'https://github.com/NostalgiaHQ/Nostalgia-openarena/releases/download'

/** The part every player needs, and the part only a server reads (what its bots know of the maps). */
export const COMMON_PACK = 'oa-1-common.pk3'
export const SERVER_PACK = 'oa-2-server.pk3'
/** The pack that holds a map. */
export const mapPack = (map: string): string => `oa-3-map-${map}.pk3`

/** A release of the packs, and what each of them holds. */
export type PacksPin = { release: string; files: Readonly<Record<string, PinnedFile>> }

export const PACKS_PIN: PacksPin = {
  release: 'packs-2026-12-31',
  files: {
    'oa-1-common.pk3': {
      size: 79807204,
      sha256: '0af427c80fbb5171745baa4d5cbfa6551dc4dc68f77e3745001ad32ada2c2b5f'
    },
    'oa-2-server.pk3': {
      size: 12281769,
      sha256: '8a934e8ca7bddf476ae03d95fe402388a273ada0f2f332c2f1ed784a16173b9b'
    },
    'oa-3-map-aggressor.pk3': {
      size: 1854529,
      sha256: '2dfeca8162b6289db5118a266676091ae0a396a5ddf39c5ebe46b436942d7bff'
    },
    'oa-3-map-am_lavaarena.pk3': {
      size: 3004295,
      sha256: 'd4d4e4afc4769bb100eda335106d54e09ab090e9674026ff25a5eb6a52f32fd6'
    },
    'oa-3-map-am_lavactf.pk3': {
      size: 3515952,
      sha256: '0a140bb71c087b4bb6e13a0509d5a95ffc020e24a533af3131f1aa05c6a328e3'
    },
    'oa-3-map-am_lavactfxl.pk3': {
      size: 3759125,
      sha256: '8a514254c4a0204f4b1e720e5cc7e8df8842569973d624e3e91dbda17ffd4787'
    },
    'oa-3-map-am_mckinleyish2.pk3': {
      size: 6447364,
      sha256: '86d6d1e734a17fd77bab7a3588ebabde8c24155e5d7ed9a33a5649fbd681b24c'
    },
    'oa-3-map-am_spacecont.pk3': {
      size: 3047119,
      sha256: '62c51f87f312b50653dbb127c00a72594e05109061025909fdbaa178afc549b4'
    },
    'oa-3-map-am_thornish.pk3': {
      size: 3226396,
      sha256: '38187dec5515b53f58b9a27733abe749369165fd3f1e9488b6596cb7b2af24ce'
    },
    'oa-3-map-am_underworks2.pk3': {
      size: 5791864,
      sha256: '6ef0f23400df98a53b52a71dbbdb778b54e1115e95ac908948f2f009f04a4a4f'
    },
    'oa-3-map-blitzkrieg3.pk3': {
      size: 2737966,
      sha256: 'b212a8bccbbf729ebb721220171d37b18ab2018af70f87a6e9fee1c5a3766f4a'
    },
    'oa-3-map-cbctf1.pk3': {
      size: 5730170,
      sha256: '7a8bab8274001af6e7ac087707237168a284adbedc8c7412379ba5c9de11361e'
    },
    'oa-3-map-ctf_compromise.pk3': {
      size: 6232396,
      sha256: '96a6641c1b213403d3abbf4078e959bf0afab4c45c873e468478835c15ced0ef'
    },
    'oa-3-map-ctf_gate1.pk3': {
      size: 3065522,
      sha256: '96bdc168c7708608a252c1d1a781e91269eeae0f1bb37f4e0a8ef454a5c582a7'
    },
    'oa-3-map-ctf_inyard.pk3': {
      size: 8347944,
      sha256: '138439771e44c5d0a67ceb53513fad8631a3efa79811a2648e3c468f378b9880'
    },
    'oa-3-map-czest1dm.pk3': {
      size: 2900194,
      sha256: 'e3bff28cd99854c4f77adf9c59545d34d3aeb5cca9ff670c7827b5dd7dc53f97'
    },
    'oa-3-map-czest1tourney.pk3': {
      size: 3073480,
      sha256: 'a742c26be0ac226513f69b75eef77304830bdececd3c93ff62d3f787dfea7fb2'
    },
    'oa-3-map-czest2ctf.pk3': {
      size: 2528555,
      sha256: 'fd03d698fb21a4ae987d85c86ea3900d422a527cc6a5e852341d2b219b6b4d9d'
    },
    'oa-3-map-czest3ctf.pk3': {
      size: 3325118,
      sha256: '18b0009af81238d190f3454e7ec426d51bff16e938e023d81b4262de2f52543c'
    },
    'oa-3-map-delta.pk3': {
      size: 5827281,
      sha256: 'cbe97da2271c374772fe17ebb788223fbf2b5c28384c6331f7ae01bf3f395110'
    },
    'oa-3-map-hydronex2.pk3': {
      size: 1674842,
      sha256: '8e9e91395eca161982c7d89eb048884fb0b8c73e449bfe11b7cd34ba3eba7e3c'
    },
    'oa-3-map-kaos2.pk3': {
      size: 4325924,
      sha256: '55dc4532dd0386b4d928ef24a20018b43e50669296dec913eb52b3d5d4405c43'
    },
    'oa-3-map-mlca1.pk3': {
      size: 7198728,
      sha256: '609ae350989ff09cea45554a5f45f97704ebfcec71e074dee631b3b248a11a33'
    },
    'oa-3-map-mlctf1beta.pk3': {
      size: 2953924,
      sha256: '86192e3ad57185b972aff413730a5cefccbf57f1361851aa18632859b5da1037'
    },
    'oa-3-map-oa_bases3.pk3': {
      size: 3681268,
      sha256: 'bea8ac7cac6c263b3c8ceb7448ba6fd422c89241650c99ff62e4494019e66117'
    },
    'oa-3-map-oa_bases3p3ta.pk3': {
      size: 3712687,
      sha256: '033b5fe149af3b793fe7d2d3baa012482c7809b79304d86ccddd9174d52c518c'
    },
    'oa-3-map-oa_bases7.pk3': {
      size: 7436680,
      sha256: '4e678c66fa6108e7d68edcb20dd8b89ed647f62aa6484a79b94d4e188c37a7d2'
    },
    'oa-3-map-oa_ctf2.pk3': {
      size: 5556062,
      sha256: '2a2d4f65381c9b9293774e9e3a49e05b75ded64fa8b9621c80e3081a615d7c42'
    },
    'oa-3-map-oa_dm1.pk3': {
      size: 3104555,
      sha256: '62193f9f016d0dfe2ba42bc2603dac0084d4959dab82259ad7ea5d217d1a430c'
    },
    'oa-3-map-oa_dm2.pk3': {
      size: 8000838,
      sha256: 'b2269a53e9fdcc3e99251d0f6773b0c1ec366bb2c767dfe19045f54f8247d015'
    },
    'oa-3-map-oa_dm3.pk3': {
      size: 4623311,
      sha256: '724d59ce59f504a20b4060f9ccd119a8a994b11b14d0c0cc92798346de14219a'
    },
    'oa-3-map-oa_dm4.pk3': {
      size: 4163864,
      sha256: '482f479d9884ace3c6dff40e1cf3d22d328f9317eea0ce8a82be6c592afd9f45'
    },
    'oa-3-map-oa_dm5.pk3': {
      size: 6951107,
      sha256: 'd0a5eaf9c748e201bf978867d9018377d14905dcbe0be786d586fc4fa3eff7c7'
    },
    'oa-3-map-oa_dm7.pk3': {
      size: 2073691,
      sha256: '7c52840992a6a0f5980f9a7bc58ed99997f9f9f54d120ce9e0aec0da544ebcb4'
    },
    'oa-3-map-oa_koth1.pk3': {
      size: 7652213,
      sha256: '537db555824dd8b8843678960654e4d284e0f9c2ea8ce745f4b61d4c4ec70c5d'
    },
    'oa-3-map-oa_koth2.pk3': {
      size: 10984119,
      sha256: 'ac9f643e3647a8088119970864c795f1f0f0aa634a2ad7a82cdc46876b188f07'
    },
    'oa-3-map-oa_minia.pk3': {
      size: 6032335,
      sha256: '6daf4b055e0690c1293688aba457cd1b8fa0a347b2f9fd145c735fef6aa7e4cd'
    },
    'oa-3-map-oa_pvomit.pk3': {
      size: 1853054,
      sha256: 'a042270f664263d635f3ab66afc7ccde728724f60d07ba414d0f931f61aaea16'
    },
    'oa-3-map-oa_reptctf11.pk3': {
      size: 2292750,
      sha256: '1d24eb772b9188715c7835d58a78dbb298eaa3fbc175e8231c6a48ccb73c732a'
    },
    'oa-3-map-oa_rpg3dm2.pk3': {
      size: 2449876,
      sha256: '3e8f7f7678ec4d2043392d13f92fb3ad98f20b110c7ad5a04f7013389a8b0376'
    },
    'oa-3-map-oa_shine.pk3': {
      size: 1498636,
      sha256: '6ebe827bcac2f109a105fe870fcb4a0891b64b97d0b78fa31e7847358a8f4685'
    },
    'oa-3-map-oa_shouse.pk3': {
      size: 2318181,
      sha256: 'bd03298a52513d09d2f0198d32e0f407dee27bf1a1ca553219c58dc66e367594'
    },
    'oa-3-map-oa_spirit3.pk3': {
      size: 3420646,
      sha256: 'fa4d913f28854b9ad6fab3a06b0015226d4d3905831f88c841bb740b37e19dba'
    },
    'oa-3-map-oa_thor.pk3': {
      size: 10304364,
      sha256: 'b3256f1875ad0db6f1ecfac0e59f56ee26c6ebdb633564996911636eab879224'
    },
    'oa-3-map-oasago1.pk3': {
      size: 1343059,
      sha256: '3ad55334a7ee3cfd978ab7365a0b696bc79e2c758d910e61a4753ee3ae5b4295'
    },
    'oa-3-map-oasago2.pk3': {
      size: 2409337,
      sha256: 'f64b3109c2c5e26b88631b9f9dd8b895fae0cda71e6255f5439e4c5cfb532863'
    },
    'oa-3-map-ps37ctf2.pk3': {
      size: 1521609,
      sha256: 'ca2cc1af390d44ee6a9e4534cca39df036afe8d9595479e4713373a393be31b4'
    },
    'oa-3-map-ps9ctf.pk3': {
      size: 1648728,
      sha256: '3c005d6ad530102be5d128a81ff0c38c5e924a5eb97975504e8e95eadd0dda72'
    },
    'oa-3-map-pul1ctf.pk3': {
      size: 1342209,
      sha256: 'e2e3b4309c7b63974c5626c6f4bcc0a7e521d750ed4bf599bf2d93b9f1accc64'
    },
    'oa-3-map-pul1duel-oa.pk3': {
      size: 6694878,
      sha256: '447c534bbf3fc36a072fc659a9e6dc6bfe64e530689521f6cf162bca4c866f19'
    },
    'oa-3-map-pxlfan.pk3': {
      size: 3499289,
      sha256: 'c689bc24c80cbe95368f4ba112fb2c7fb3de4417df53e57e75497006c3ccb015'
    },
    'oa-3-map-sleekgrinder.pk3': {
      size: 3264746,
      sha256: 'c0a9552b720d5959c37ab560306206787423c0bd9d7f1bdb5082ca0efcdf8f5f'
    },
    'oa-3-map-slimefac.pk3': {
      size: 1841260,
      sha256: '11172d27d6da2fc08a1e64a95e595df29dc76df81c81eb5895e7d3d87773f224'
    },
    'oa-3-map-suspended.pk3': {
      size: 3372441,
      sha256: '8852aa8cfbef628cdab37b205f7bea02fa9ee248f23e3ba639a3e17025b08855'
    }
  }
}

/**
 * The game's code, for the server and for players: the release's one pack. Its name comes after the other packs', as the
 * engine takes a file from the last pack that has it.
 */
export const CODE_PIN: { release: string; file: string } & PinnedFile = {
  release: 'game-2026-12-31',
  file: 'zz-nostalgia-openarena.pk3',
  size: 452317,
  sha256: 'bc45d72ee81a6ae8b11e0f861528eadef56a47b5b4962421cf5457ed58d89a4b'
}
