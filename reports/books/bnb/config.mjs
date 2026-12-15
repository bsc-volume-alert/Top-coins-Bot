// BNB NEWS-BURST BOT — settings (owner approval "GO" 15 Dec 2026 14:43 UK; ChatGPT sign-off same time).
// Separate from the Solana bot in every way: own droplet (bnb-test, NYC1), own folder /root/bnb-burst, own pm2 apps, own keys and data.
// Scope for the first real buys (owner's condition): Flap bonding-curve coins whose graduation destination is VERIFIED and whose sale route
// after graduation has been TESTED for real; graduated Flap coins on PancakeSwap V2. four.meme, V3 and Infinity stay off until tested.
export const VERSION = "bnb-0.1.0";
export const DIR = process.env.BNB_DIR || "/root/bnb-burst";
export const DATA = DIR + "/data";
export const CHAIN_ID = 56;
export const A = { // addresses (lower case)
  FLAP: "0xe2ce6ab80874fa9fa2aae65d277dd6b8e65c9de0", FOUR: "0x5c952063c7fc8610ffdb798152d69f0b9550762b",
  WBNB: "0xbb4cdb9cbd36b01bd8cbaebf2de08d9173bc095c", USDT: "0x55d398326f99059ff775485246999027b3197955",
  V2_FACTORY: "0xca143ce32fe78f1f7019d7d551a6402fc5350c73", V2_ROUTER: "0x10ed43c718714eb63d5aa57b78b54704e256024e",
  V2_WBNB_USDT: "0x16b9a82891338f9ba80e2d6970fdda79d1eb0dae",
};
export const STABLES = { // quote tokens valued at $1
  "0x55d398326f99059ff775485246999027b3197955": "USDT", "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d": "USDC",
  "0x8d0d000ee44948fc98c9b98a4fa4921476f08b0d": "USD1", "0xc5f0f7b66764f6ec8c8dff7ba683102295e16409": "FDUSD" };
export const T = { // event topics — all recomputed from signatures or seen live (see BNB.md 15 Dec)
  flapCreate: "0x504e7f360b2e5fe33cbaaae4c593bc55305328341bf79009e43e0e3b7f699603", flapBuy: "0xa800a2038683844fac66747f771bfdfae862eb28b16bcfa387afa9fbacce8ff7",
  flapSell: "0x03a4693e592f5e75dc7c136acb39b146d2b4966c0e509c34f362dee02b3b861a", flapDex: "0x6e4f47630b8745b8cacbd44f42a8a33e7eea7cc08ef22fc7630f4f385784ff7d",
  flapQuote: "0x3ceb902d3c555c21c3415b6aa839104b18e4825b2f8324011ff979089a507a8c", flapTax: "0x1546924f4680b1b2e093fd251c437c8781d81a21ed8ad1895e1f2c9b78db0cd0",
  flapCLPool: "0xb1acc4d02e54a5f769cd0b689d82b8b5d5be55f2557a17d9d202e227cff2d335", flapThresh: "0x6f10bbe11587431707df676556a0551025a4f66551acdddc5793389e20f0d46e",
  flapCurveV2: "0x71a10912a55f73d3cced0d1515c2b33c396c80342522bad0e295ccbede556f37", flapDexPref: "0xfaffa0863d521c9f92f81b87ff6e52ce5d5e2a4b856f15cbca113a69f0c813ee",
  flapMigrator: "0xcf2372b9357f0d392563d2cedb11e2b3bf0c14d2b8b75eb8bad073bbea9b0ff9", flapVersion: "0x37502bf23c59a12e1036e7580a8dc056803623dbcd0885abb882adfa069ac89e",
  fourCreate: "0x396d5e902b675b032348d3d2e9517ee8f0c4a926603fbc075d3d282ff00cad20", fourBuy: "0x7db52723a3b2cdd6164364b3b766e65e540d7be48ffa89582956d8eaebe62942",
  fourSell: "0x0a5575b3648bae2210cee56bf33254cc1ddfbc7bf637c0af2ac18b14fb1bae19", fourLiq: "0xc18aa71171b358b706fe3dd345299685ba21a5316c66ffa9e319268b033c44b0",
  v2Swap: "0xd78ad95fa46c994b6551d0da85fc275fe613ce37657fb8d5e3d130840159d822", v2Pair: "0x0d3648bd0f6ba80134a33ba9275ac585d9d315f0ad8355cddefde31afa28d0e9",
  v3Swap: "0x19b47279256b2a23a1665c810c8d55a1758940ee09377d4f8d26497a3577dc83", v3Pool: "0x783cca1c0412dd0d695e784568c96da2e9c22ff989357a2e8b1d9b2b4e6b7118",
  infClSwap: "0x04206ad2b7c0f463bff3dd4f33c5735b0f2957a351e4f79763a4fa9e775dd237", infClInit: "0x426cc62fe6a33a40ba2788c2c87a9c34ee4582b95bc9fa5a7bb7ae70b750b99c",
  infBinSwap: "0x3e8aae37f890eb1f9d63dd4d2062f3f0be757848a0f0760e4f3e53dad556e861", infBinInit: "0xddfde5903015c0eb1671976c6c8f760f1328bec57f15286b6bdab2f955cab9c9",
  transfer: "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef" };
export const TOPICS = Object.values(T).filter((t) => t !== T.transfer);
export const FLAP_SUPPLY = 1_000_000_000n * 10n ** 18n; // every Flap token: 1e9 with 18 decimals (checked per token via totalSupply before any buy)
// Feed
export const FEED = { headSilentMs: 3000, maxConcurrent: 3, retryMs: 100, maxTries: 6, cursorEvery: 20, recoverMax: 2000 };
// Solana → BNB conversion at the same USD value (owner: identical setup; SOL ≈ $57 per the brief of 14 Dec)
export const SOL_USD = 57;
