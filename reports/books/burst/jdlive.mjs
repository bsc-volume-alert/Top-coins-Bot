// In the repo this re-exports the Jack Duval order code so the news-burst bot reuses the SAME wallet loader, transaction parser, bonding-curve
// check and signer. On the server the deploy tool writes a copy of jd/live.mjs (same commit) to this file name, so the two bots share no files.
export * from "../jd/live.mjs";
