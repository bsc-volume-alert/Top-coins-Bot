// READ-ONLY (9 Dec 2026, side-wallet pilot step 3): REVERSE CHECK + MONEY LINKS for candidate wallets. For each wallet given: its own-signed
// trades in the last N days — how many coins it bought, how many of those the public wallet (Jack Duval, BAr5…) also bought, how many it
// bought BEFORE his first buy, its SOL in → out — and its plain SOL transfers (top-level system transfers in transactions with no token
// movement for it) in and out, with known addresses flagged. JACK = the public wallet's coins (mint, time of his first buy) from job jd194020.
// Key from /root/older/.env — never printed. usage: node jd_reverse.mjs <database (unused)> <days> <wallet> [wallet …]
import { readFileSync } from "node:fs";
let key = null; try { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {}
const RPC = "https://mainnet.helius-rpc.com/?api-key=" + key, a = process.argv.slice(2), DAYS = Number(a.find((x) => /^\d+(\.\d+)?$/.test(x)) || 5), WS = a.filter((x) => x.length > 30 && !/\//.test(x));
const NOW = Math.floor(Date.now() / 1000), FROM = NOW - Math.round(DAYS * 86400), WSOL = "So11111111111111111111111111111111111111112", PUB = "BAr5csYtpWoNpwhUjixX7ZPHXkUciFZzjBp9uNxZXJPh";
const KNOWN = new Map([[PUB, "JACK-PUBLIC"], ["2UPzAimP45QrxJbp5GvxtGYSgdQ1yxYemL6oZrTgMt4s", "JACK-FUNDER(1000 SOL in)"], ["2U718GKJuJcR5FbRPEBBuaXdhBRiwtT4x7CNxs8J3mq7", "JACK-PAYS-TO(536 SOL)"], ["7uTT8Xi5RWXzy7h9XL244GRgEycDYDhLjr3ZyNdXi8pZ", "JACK-PAYS-TO(100 SOL)"]]); WS.forEach((w, i) => { if (!KNOWN.has(w)) KNOWN.set(w, "CANDIDATE-" + (i + 1)); });
const JACK = new Map(`
ADbGLjuhKQV4924bd7oKSbAYxgSJpysoF8pQ76hSere9 1795994193
5SegmKjCfMGn4REhF51PkXQoS43V4e5rp4Gk6iPTPr6b 1795994405
HPFrWyUcoCvvQrArrD7jUUyK6HoQ4nNW9VdftwUUpump 1795994707
GbdznNQ1WRLsnsGFGTpUXxQogPMJ3WJkspb75L589gGG 1795995746
HsyR2Qv4E7K6bUHQECc6fPmSUcKUCqrqiwiYzj61bE2F 1795996324
Syc5o3QP92zMJ2XXq2YJd2G5deSN3rAY3H3ty84pump 1795996610
F3whvWF9mZE2Zo6WiafHX6Nqn45RnKHZv7LPVYoZpump 1795996730
4UsBLWzzvTe8XUqXV4CYk6pwKsqBafV2snxqJgbwpump 1795997216
GTSuAYq97NXVqLMmtM3EuT21HSxgqiNePjhQcW2SCsR1 1795997387
FFkVguopmBamKoi4AcyuKh5v5rmzu7XtPk9d2ddTpump 1795998369
HHSFj8Lu5aWDoK2cyC5dzic5oReQTeEs5JbSoteRpump 1795999699
8EHeu9YBrygkrTv8vMC4RNpxDoVzLX3yDGmAtP2Ppump 1795999930
4tdkvbEf4repjejbz7ReXhpNKm7WaXuuAYCo9Xnxpump 1796000314
5exwHuWuByBcg8A1mBNsVkQqFuCScxnV2spXSTSnzNr 1796000637
Fbvf3iwDTm2TfvxLKp8FZi3cCNELRDcXyP3Q4vcA21Z8 1796001650
5PLExJwLRmtqLHxGaJ3VpW7HcCAZeCGbRqPRDCjdpump 1796001744
6r5YfCR9NcuD5CK6Nb3rxHrv7u9v7rExSFptSxWnpump 1796001926
58BBJp4htYSHRx9PeW86jsmHqgKcYWMofJxDUZnfpump 1796002472
Cq2BHnDRqqpy723DWd1vUMnXHe5pGE41cXAHQGkwpump 1796003441
FQjTd37dSEibLB481Cw9JZcueiLrgEeiKM5f5Kafpump 1796003843
2ivZ5tAGejZ8kABgEN22jNcFeXBZ64MSfFdYV8MFiTTK 1796004522
6oJzwtfitmvBa5TQL3MaXqzjsT7CFHachquxkYKApump 1796004858
4FsVUqjvve1gpZwQSn5Gs8MZ6JjEamKWq3XsGz5Spump 1796004888
86RRmwMhxix2dF2cHuZJp7bdtcWZYzQSTjrbRzQwpump 1796005034
DW6AcDwiTQx8gDbAzZf19ZbK6BMqnxcAG48HKK2Vpump 1796005056
5VFapfhsm5CKJof82ZY6gSYGfUQ9zac6gsNnqzjupump 1796005107
9PvQogrEDW6pKkcuQiarFWrLFLkD7kVjG6pHShCnpump 1796005372
6tYzBdEn83nbD7WvnQZgPayJBSfCw3eT8yKrmzpJpump 1796005534
4Wpm7LcZPCC7gWXTvA1B4XeFd31VCNtWnACLCy44pump 1796005706
6L2JzrL42Mp7mYy8mGhSAqKZWmJHgVLayNaUY3g8pump 1796006005
CCVtCCLSF1vM1oPLi87oc7dPBqS8vQFpzYaMZ3y5pump 1796006256
5cevnnr13baTD3GCcxCKHCydWtiy5n57BC1Zq2Vkpump 1796006350
H4JGe1CnDn4bGfLtyX2ZXsdPsB39waiCTTtcm8fqpump 1796006406
4otWcJGZgAwYwcmd2Mutstir39kRCJuY7dYpfh3epump 1796006570
6Ki7c3xeapdTpLTtyhMBLRrbq2ge1pxqeuXieHAVpump 1796006750
CZknrKNER7yqtbaF87XH6eqR6H2PuySeSw6RkLjRpump 1796006946
FfBTzqov1gaHECdmeHDdS7N1db7YPhbRwaRdG75dpump 1796006997
Fr6WWCkru3iGXSGtikMYr7imB3ikq77rRRoo8CUVpump 1796007094
DThpPqVi7qZcM9hyLBoUrS6TLL7jABiVqELEnqRGSyA3 1796007156
HW47ZpCDyPJKeJBEU6YDYKxXeY2GsAtuAjRVqUAFpump 1796007210
7eQXCZPsvo28NW7XpRLQh3aPTEpWPkTtXLUEQL6Fpump 1796026691
2GB6f5FsiuzkY4cxN53EZ1NkdwKhyaPm3PP35jvPpump 1796033817
BY3c9toyZs9mqAPaLwyHQVZhiNdTWcCVAzK6vdT9ERgh 1796035315
D1PYLjfmTKLTaJcrBZcTrBVKvsdCJ2Pk1TJM5jVvRPPB 1796036521
FosJzt7tJKUBNRdeXTf2Q8KxsJUHhp3Svjgviry4pump 1796037114
8WNA9i5SzX94zTbeyqFoJDgkQEG1wQEnqSiSBZe2pump 1796037336
2USuK9eZCzE7nN8g4gur81X5kZtEiAT3Wo8L7rpf9zW6 1796037834
8nkJsVmgWfqe2iKCgbDFoTmGTfgCnrbhm41yze35jvPu 1796038048
GAgc84TCFn7fb2aBTyJDUoceiVLsqaq5qU6q4RLGN2qP 1796038786
CWfgtxi9vwtKySr5hzD8pBaggR5DTrqtb69RvS7frzv9 1796038879
6qmeBPYW4LFF8fyu9xfDZxvG6175fuiX4FePiT9oJhfr 1796040467
65VrKxfUqxREaDucpumbTCUytyrpcoLeRQ2sE2fVdKNB 1796078338
GZiNLiRppivNkkrS8LNH6224t5t7niHvwryvmRf4arZP 1796079866
5HDifnvypwqEFd7t7vqZsg3SSJHmjpC6FANUYjPQpump 1796079982
8qYhwiN2SK8pEBrzzBo9asDtk6TB5Es6HsGFXSdYopqe 1796080432
4VsFWBeQCeiyVuE9HtHbuaLyJVhbt21AHpKbuD13mpbF 1796080729
NUxiMe3SztPFJVYmippfeo7JwhvEUsEPo3YXeNMDt5H 1796081393
9FE1ditqdVUbqtATtDz5czGp1rPdhJPAnFBDFXuz3A5z 1796081701
88xDUSptrUZHrthgsx7DVz4BTTJsLiF3XbLJHwvNZb3q 1796081965
8rSPPYDjGivceW3iqSpvt9qXD4cGSYirKYLUCMkipump 1796082038
FYQUgqpWheu3nMkDwtQHq7kWQACd8mKWWWdc4kHJWZow 1796083149
G7BiEBBWJZZ4QkrWYxh9QFKEkN7KyugeDVREzxP3cUiJ 1796084096
352ak7W6KguAP6fjtoUZTecckQETyaYGunqt4AHCypfj 1796085154
DKR99khZMbPWchu3PYyC8vPJhrtFN2iTnn2zwXu3Xn6x 1796085264
4r3qQk2UXJqo3h7d9Z3bHMXqrpq8ZypKzgfgMx6fpump 1796085507
Dtw3v6x4mXhW6YdVcUGGq8votFeEmVLn28Bxu9Zipump 1796087126
9YsbgeJuLHK68eR7DMFdKb1pf3VZWPgA2S18csoQpump 1796088061
7fnybu9bnXgkHJYZrmT9SHq3J9Aux7VbqvQrpUkmpump 1796088466
SJYX9qY46ffTXXU8dH7ivHHyr4qAnPPjPkwoB9b2Nw5 1796088756
8w3vKxAZbxu3nmnsqJw6GMxLMH8KZ6q55akPM1tQZd6Y 1796089023
9pD6Tzsg81Xpse735Ue5Uf6xPPMWMudQA5SAhtHvpump 1796089140
FiMgsegLwehk6MBv2eePCdTvmyW5isTRSAKnt7Djpump 1796089404
4cUNUp3zueJCsaxcqCqxyMHLn6XnDYg7yamUbBCspump 1796089580
79caF7L9msfXAg2F6Ybvnx7hCYnnS9XpBnjmEh7qpump 1796090952
DRQLVaBXuJPnTDqUMCfaimNPqEyXJeBhmLp5pbCPpump 1796102644
3MWjeaTFAYA8o7GtxVGbvg5BhxSNKh2os2KQKqTWpump 1796102931
36X4JXT44TMecw9KjJv6CrA2RiGJydQbjCF3KpBrpump 1796104952
Gu8qDGvgyUQfUKBfMtcwQ9MgaA95YJSbPjoQoQ7pump 1796105327
5gmEXeSAPAeEdJh4EzPeU2nqjVhAzhRDMxagpWDrpump 1796105590
3nzDZjx3oF1A9kDhij2St7VX6GwyqgMUFNB56z58pump 1796105929
6CWC3VDhxqYArntPQ9ypvPFZQoVLRLx4PPZtZp64pump 1796106232
45tH6p21mu7Af7ZoGWGJhn8unuA678v5gsesFLgjpump 1796107430
FDzDpJ9XuNYeGYPtFu5FjuQ54wAwFgS56dV4Afv1pump 1796110488
35BfKC8TG72ifJDLXmwwhPCXnkmm7eNbWyoGUmgepump 1796111702
J4jhACYWPYP2dTCZt4fDuWDhQz21cgPCmjqthAJcpump 1796121670
42jMJGyVFJ81vicsso2rkzY5km3FNGZaqgsDPyc7pump 1796125659
GAdLyq6Amf8d2ms7c7SkBdgoBFQrxm3uw8KyTJ4Epump 1796134235
HNTkVzoSfwbXuBx62CmjHW1Mr71MHKaxVjvywZCiey4U 1796166149
CZTt3sjGwdunEnW5YVfqDCEpHXFytY1b2tEEJRthpump 1796166313
4bv1Vy4rsEeJJywDi4Ho59otbrG24Wj4N1KhAU3Npump 1796166436
A9yApuQHaYEbnWGfAossDvY3xWuTy6YBehxbptkche1a 1796167515
H813qgD1dMrQtUZPE4wBTjyzeK9SFQ9NoGYjzvncpump 1796167655
7Y63YuwZoLpxzDucqRYwcGiRtsVp2WYf1j2EXArEpump 1796167777
9HYeQmBQ6CaPKyMCa19wcxNpyyULsurSqpLUHZ6JHR6P 1796168812
6fsVSXRYmQza7F6XZoU6ardqQxwxgT8VbYVb7KmLpump 1796171111
F48FcVZSX7yj17mN8ig4GQKY6gM4QK3gzRgxTrTegam4 1796171203
D3Pvm9beonUGz4VLGnZA9uMUs6ekhT3hNu1k6dcqpump 1796208610
yc2CDjA4bBr7UscrF2YmuUYhJTfET1Zd1hLCHtvpump 1796213938
B2kT96WGgDes667DJJZsCFu3s26hN3J1pEAHm8gdpump 1796217195
5V4pdoa9f7ogwEwYmrZQLr41aactPyMUPXm5h48Epump 1796220281
9BUiVm4tPWcHVPni6Eg9mAZr3yGwA1XHdn2h4xNLpump 1796278823
FKj1rbxkFfB9L76vZk5WcQiWvXNTUa4w6zt45Egdpump 1796281973
BhAvqe1imcqQNC6WGWgveUkBacZ7jpAVftiNGDY9bonk 1796282282
EmbMewUSEd1tQV5YLQ4y8FDgARcq8wpr28rRsTWGpump 1796296330
3AevkpxaGGe7nXQsaJveKwXChZ6LpitduTFp6RMopump 1796297541
51HqyNr5wdZsQWFtGJSVyWSqCyN4Lm8ktuYPKa43pump 1796302022
9K69fmcrRJ5VU8FNj66NCrjwzfzvPtJADSwSRf4cpump 1796304042
EpE8ZNhDfXpJRLX3BKc7MjcRk5HArQBcFLJDX92Tpump 1796304477
Csc2M2wnP7oxDTrXSWBX4mZccu7xKZWwQys4fPMcpump 1796357566
DERgiqWBynxd5sXLKqka1zqwDhFWREzgYBhk1piLpump 1796358032
9bfCdZXWURMhyNhNonvkgHUqRgw4FGjCSZQrvEX3pump 1796358985
AdEvg8gerYdXs3rswXXpdrJsKYb9GKLL2iXFmCbdpump 1796359337
AYN8KM1syGYEZ2S8WuD18qhxukPGKToHbVbzvBBLpump 1796359565
4TKrQthcvSaa66MXbLdjKy6ajkEEpdsAWhqjuDpapump 1796361041
5RNytqnAmgGWHog1CSKddv85M22ChGkU9D2LFANEpump 1796368357
Ai7EbpBuApWCVV6sS665bcEkRCQT54rGv7tcDmuqpump 1796368522
68E4dmSnxStthM3MU3xNmePtXBJzDMdJbNxCBrYupump 1796368857
2ECjFPM5KFg5okPTBEFrnQ9iKXQftbqzEaYkZFXvpump 1796369019
C6zrhUhUzDaKuYUmUgcXXLEEyJUxPie5tDTApHKApump 1796369732
6eurRufeqRUw7brJAHXwkyx3NMpCYH11fR6LzTdUpump 1796369840
3XVMkyy3oxckZbBVqHBGMcroFFG6AujZy6s3NhVApump 1796370441
Ezxp7qp8Uf4vxd1c8GRryHj9kozMtJeQ2WmmpT4Jpump 1796370874
8ijjYNZeKfPsCiJuJ1A7DGu8ZyMyYhSRSRjGMwy5pump 1796371216
6EKVFNRb8hPhZybQeQsx2WbpsjzykDMo9dBWs6oNpump 1796376794
4DMzszZyYK8SviZobYXvhpXNAMisEdTMaruTSLBspump 1796380541
HUNVfzysgYuRPj6AGvt71qMqsXcTjXX6QR5YR2qQpump 1796380960
FSPkN3G3p2PD1twzuVXGeG9vaeuvueRTFgDGiWGTpump 1796406034
Ap2EJowGKPWDDzg5yVsNkx6zAZgfpwXnP2mLhEpJpump 1796407800
Gx5pseus49D1J29f7pahFHKu7vFqiJVtFsiFKPr6pump 1796407940
Dobf4xjaSR49B7NFjtZeGdGZ6aCmy6RDVjK5VKfipump 1796408532
oazKXbZaoUD6wvgDu6H4cnCeTXbFzgxPArHCoZrpump 1796409756
CFhpCqU8cwctjgnx4BQypyS58V9drZ67mSZNDgkMSqQr 1796412684
FaykZrH4BdA5Wz9d4HAFHc7F6assiTEb37iEFUpppump 1796418028
5VhyZjg3ivYeVNwGuUzNS8Re4JvVxfAFHyzVYtUViRcz 1796418219
6LgYBcxGsNWQAXX1m7CL5ZZYFsmK8z1BRUcM1cefpump 1796435186
2oeBSqspVtFDVKMGvkS2NJkno11qj5JLU9hATo4npump 1796442061
Fsiy9ATm2tgNtSWwvjgqof1AjFtw692y7DeXfjEWpump 1796446045
A8kDJzLMfcrRmTYyRJdHejap4qtKnKDFd6TPWqnhpump 1796446330
SAFEPEaHa339vjPuLPjtZuAv8romUqgJsDJAC5rZWpf 1796447352
5L7rvG4myHoRvETSHb12Grj5wxi2EGf36VKZ6Dkepump 1796448192
NF6JKQUeNBXpgBExg6qreMitA3eiPzhtPt1LzFGLEAo 1796448948
BZKsfnMVxzRSLKKmewdwrRQvY9f7n2cGDWb5gjBupump 1796449394
C13Y7nzi15dfEeWxszZYzmSmktiKCyanvh2yWeocpump 1796449655
4i3tmfFskeiUjbb4h2Te8YF64pc4o1KdJzCcXDVbpump 1796450698
YdfJ52zyyGg4wXsDwKQmr1qxQubhYcoJPHs8XAPpump 1796451896
BrxRVyUPcUwiJ7QJUMmZJYMkSe8Evdq2wD8XuiGPpump 1796454101
81wSytaNNZ4EnNbXQwvFAtYnQe7HgrZAorLW9jtUV8bi 1796454427
GHvBj7DUx46VAiR8p9oHQgskgu3dfzSwHpneSPMupump 1796454593
J18WcjhJaMtNM4rvX5eNneGxU3BXvS54cFpvyJu3pump 1796455344
4JmU7QY5JiUXjAZidqDy1WdMBMRiTWmdbhMpU1C1pump 1796458592
A84Nj1uNvTbyoXbiXM2cdNBs3qBYk9fmzJmZzkXXpump 1796458860
272cX3MQXJWGJFJR7qyMqDFWmMGhVwxB2jhL27iFpump 1796460093
qBzAE3ncMLtdZDB57G4716fdgY65hB2PYXdqMS2pump 1796460433
47QLU78aci3gtLDH7ra64aA5zVfrswQrGtEPYT24pump 1796462311
No1g7nzNYVhHFT5bAHephg6Q5er8GnN9swnX8pZpump 1796463182
DELU5xKaWWX7ZmRTfCmZdk6iovvHFsbq8J4BNoN8pump 1796535565
9pHRcgpJhh81kQ9Lw1aXxCwP2EyhjtreAe7qPjbDpump 1796537276
7CkokA3eqB86eq6ueWPYAq6LLKaafGPy3E4B6YDopump 1796543540
FgjohwWmi6884vRkefupLFr4UJ8zMsJMaZHz747apump 1796546278
2KAMX2f2VFbEpC1ifUmbm5HH839HoRL1tjdZTPTBpump 1796548031
A64Ecn62yVfQuVh4AmvuyYKdYBXxiV1ouytX2MPTpump 1796548510
8oN75xdupo37K7NQcQ8xCKsqJ7vUuV29jq7Er4ZWpump 1796548653
5zueaByafdst5Jfsqd4qMkvJepBkTCoLsGZNHonLpump 1796550206
GAWeYM4GnXRam7onRPD6R3ReoQz6S88Prt99YwNWpump 1796569410
HXxr83hvRpdKA2WiWLCeJgriFXTpjmGfjLtUGKLbpump 1796569821
BhtvSBMfmRmPDuo1KQ91rsWoSnnHkjThetC6FdrCpump 1796571161
9pqpppmXhuqGCgszZxhkuiMfmk9f9DSrqdmFbLM4pump 1796602632
Gdg7GWsp3Gr76VTpGs3CzTSoM35XQhgr6vWEfChdpump 1796607297
GKkyzh247p1zJBTZgNRduP8Yh5erMyfceHNJvWMHpump 1796607638
6DKWKxUmYaxsFASKbaY1n3f7nGdBx1t5KWNfdhqspump 1796608580
9mYxXuY6PGu4m39TPYiybCgg1tv5HHG4KAqtsWnnpump 1796615184
EUYmJuPHTn7oU3NRm27iRFXRyDfSrAjLJNvoy2PApump 1796615465
4tCAqt4UksG9UNdpLYponpdUkWcHfxqPnKr1cpBepump 1796615585
69NnLRNGaqdQBQ7WaPC3BFttrKRaBt1nw2tzYP76pump 1796626733
5m3KuCcHQ3GiX5DZcdm42HprjoFdK5hkZCJ9NhFBpump 1796631064
DnVcRyA66n1rXdsysaxpqhv5psrqt6d8phvMuzgwVq3s 1796631128
87ar6k4G3K2VidSrQD3y2kjCzQwA3dUCXdAYsDay3qqy 1796633271
EMvvuCsMvckhF33xwC7SUW5n6T9uUaV2UmjTKvVhpump 1796633791
nEyK6A42KyiXaPHT9k3f6evsVhmydZ48KZTy21tpump 1796635674
DwTcBdA7USq7JcvvtW5mWd8FENePhNw9QEq8JLC8pump 1796636458
6EVsn6gvGDg3aRvFJjmo1JR4uXWhdzwTFhMCfk1rpump 1796636667
GLtZk9mFyow9XxKaNuESkvQoUndMYr959SmSKTMipump 1796636987
6A3BvM1g8zm5N8GPuyHiarH7KLFnas1dsaCPMowJpump 1796637559
6q8p5qGbeQZ7eTgYagi1Af68HxuN2q4q17bzMuREpump 1796638013
4dBDWb4BXmuKFAstiZXCJw1Wrc7w6QG9Y94qsEfVpump 1796653437
2ZvGaf32qLBtFj3To1w7z63QXfJE7JFuuVd1nceGpump 1796653793
CvjYU14znZjk9zhiZbnBX6ynzJzmEqQ7CKLqAhZUpump 1796654033
3hwCMyTDFFBQxGYBijjbwzxp9ZFGxHvhUxG8m8anpump 1796655305
CyseXrXpi9nUeAg63nroB97Po3MjP6i1VuSKDuNbpump 1796713686
E3x1ukqqc5vtQSQU3RRPGTegD8Bj4v5xugWcYXy9pump 1796714834
623vvjbkvHm81Nz7FRuJ87aRrnw5gzK4xTFP86e6pump 1796715407
4nWQ51keZZu4kukjseoEFAHFX7D8pPnNwpgQ8hqRpump 1796715579
429YfXqP6287kFnh4MdXFvqwnjYahaWWAG1S6mFvpump 1796716357
7BjDwzRy8wzd49UAWvTuhdFUEMQYd9JrgvDX8epTpump 1796716796
9rQkfanVXHEWnHXFRrA2BKtCWZn7LXx69aTutzVUywH2 1796719804
46NtyULCZaWxTuiuCg68UrtiCMhYk9zgHfdFCTEqpump 1796720573
7Ri2qk6ZV5nPLvtDktEuKAQvtSgDrCTse8nMgYthpump 1796721511
HqmecUxfjyZ95PxXyqN1JRUVaYRpLaoXwh5yziKdpump 1796721650
9wgqd1p4YGTPMHqdLm9xRpWBj9YTYi6XFtJKX9aNpump 1796722506
13uxU7ow3ZT66YnqCEJVMueKxuEzm48BviZ3t5spump 1796724033
7THA1YWqXNAyugSFfNa4CthGBahGtD4HpYtAFjEepump 1796724079
AUamWmcGwBpiraPCyqFbr6UKnUCHZoPUtPPHTaUbpump 1796724161
ALdmK86RbchcapwGqYwtbiNjYVo6uqs9zia51Vj4pump 1796724685
EZgBXYufFwoWzg4FQiMt5jSDpzmFg2x36goHo2QTpump 1796778638
DaFNkMP2ZD3ayW9E9Tr2Kz6BtRFa31aqB84yr89tpump 1796779083
51zsXE3NGxnEyyTQFpARZ8EEPxpjQdKYKpibTLvk9Yhm 1796779816
5bDCa15TAygRjNdxvUnHkB4xxHFBSpH6kopdkca5pump 1796780025
FghJoeMfqqFNxAYoyCp56Wdkn4ZquwsTZb3QFXiSpump 1796784380
H4SD2fVN5x1BYuCoCvvaNVPp1JDFr2QpgmBfmjMFpump 1796785925
39bSZmxdVp8yb3Yxh9h69CHf54Dp9wvWn17SfErWpump 1796787770
5i34vAvGi1Gkhc47EoWCg8pcDaCYYV3YzQSMnugcpump 1796788935
AaTfggu2xfdz7GuAdnXJzgydBNCnV3UiREcz4YhCpump 1796789628
9DqGEJtfLPVGD8seKw8uceSHrtfywMb9b8SBNhDHpump 1796789672
FA74Gs3pUzf3uUPgCjFETKNzfCvoBRHL5Yci11QQpump 1796790285
AT1HHmtyMbhW1T6caGVMuGZD2tudybkj31nJ1wqEpump 1796790378
28zAkNxA9LSK5Jxi4zrNs4QDNoFb5RvrNQEeB7Ujpump 1796790466
mkHC5USeTWJWanvxdPnDZvKwTVBMh2PR8i4Z8VApump 1796791181
3vxcHNDp3N1U4XTR6qtWF5N8nGNB6QEMASX7px4ppump 1796791728
JAGu7sx4o7hY38uhB9MrpRCceS62aKPEcdGuvB2dpump 1796793743
FWHDBNaddirYxDyvH6fqAJ4xKP6Fk8MQYqx7s1utVYPK 1796793844
CddDnKfzyKqS8bEnbe6MtXcRfwifK41Y8zw5hv4Wpump 1796793947
HDpsz5UDpUZfF2feYjLHwCVaH7XMjmxVRiLf1cEEpump 1796794543
A8NWwqXAYdCAPeDkSA8MD3dSLQxrYjqVe4CyGVF3pump 1796794635
5fb4JKdw7kCm8qu5V4cRAH4yYNZSV1ENmV5H5X9pump 1796795132
3VdCUY5BUvmZiwcrqRHLGhRt6f66TYaxoTi8zroHpump 1796797745
Ab7pBv6iZUHEt95JqFZcb1dwi9o2JjKnkmPArjr8pump 1796798506
ABVKXCxFocC233gb6tp3AJPiG67651v57e93TsErpump 1796798919
9iBQLw5ELqDpHfM8zYNbstWETQ2VW3faq8znKJS2pump 1796802079
8kbU6hRGnhYPJ9Mu4EvSHaJQQdQ5iTup8A3rcF1Spump 1796806276
HJiP9BKJzZEeseqv8ZqaapeA7cCikK2nfKB5J7Bkpump 1796806698
A9HgLiWr8htkbRaVRGc6qKe3mAU6s3fPZMfagvrqpump 1796809773
GAdXBfg7Bkn12RubZmb1y4mRDezhBNHfgeyPk1RFpump 1796809936
59cgYf3gF8Ei9NZ1oz5oqkbuem6zAAVg68zTzGEapump 1796810195
Hanu8PSycnkMw8qBCm3LyxeUb2iyhH1mwFxUv131pump 1796810434
Dm4SAmWy58r8oAscKsRmThehuLbrNNSiZtmduZbNKmGu 1796810897
6GugVQNW7hquAicbcFnZrRMqyAYAjT9Swi88dvZpump 1796811183
3BtrUWW4ZuVZQrxhtQbMYZuYSsPkakvqFB5Db9zhpump 1796811495
2vZAiXYjBxAJSE36yKGwD5CoyrkoaMyy6n9nAoe8pump 1796812009
36563mpryg9gzet75YCHAM2jEuTGdLig9DAmMnoepump 1796813259
FhdsZsuNSxxgoKZzDGVaHfbGTANiuj1dbTgKDrqUpump 1796815313
5Zx5a7twLtFL9AWdRHjZFtZVFej6bMdzpECPwb9Mpump 1796816083
3SakgkCnr6o4iioZecpbWaqq9dSYoQAcekKThF7Ppump 1796816493
7jHGjfwer6d7eMjvPuHJdxpRxsQk7TDZ7BxVyHEFpump 1796818494
ArJB33B8L7kjmLx36FFzWem815jbzb5iqVe3VBPwpump 1796819420
BRMphVq4AEcodum2qJVF3TKdUptfDGtRxTc7MCQypump 1796819528
6rsWMv6M4M2JS8qYCfbMwjKncc5zKveXBaks8v4we1Y3 1796820165
FVB6iBZf5DpUaiBRQiEdgSp7PsQfjJarMkRT9gvZpump 1796830709
`.trim().split("\n").map((l) => { const [m, t] = l.split(" "); return [m, +t]; }));
let calls = 0, rows = 0; const rpc = async (method, params) => { for (let i = 0; i < 5; i++) { calls++; try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }); if (r.status === 429) { await new Promise((z) => setTimeout(z, 1000)); continue; } const j = await r.json(); if (j.error) continue; return j.result; } catch {} } return null; };
const UK = (t) => new Date(t * 1000).toLocaleString("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }), f = (x, d = 2) => (x == null || !isFinite(x) ? "—" : x.toFixed(d));
const jackIn = [...JACK].filter(([, t]) => t >= FROM).length; console.log(`REVERSE CHECK over the last ${DAYS} days (${UK(FROM)} → ${UK(NOW)} UK). Jack's public wallet first-bought ${jackIn} coins in that time.`);
const T0 = Date.now(), BUDGET = Math.floor((12.5 * 60e3) / Math.max(1, WS.length)), links = [];
for (const W of WS) { const t0 = Date.now(); let tok = null, nTx = 0, signed = 0, lastT = null, cut = false; const coins = new Map(), sent = new Map(), got = new Map(), add = (m, k, v, t) => { const x = m.get(k) || m.set(k, { n: 0, sol: 0, t0: t, t1: t }).get(k); x.n++; x.sol += v; x.t0 = Math.min(x.t0, t); x.t1 = Math.max(x.t1, t); };
  for (let p = 0; p < 400; p++) { if (Date.now() - t0 > BUDGET) { cut = true; break; } const r = await rpc("getTransactionsForAddress", [W, { transactionDetails: "full", limit: 1000, sortOrder: "desc", filters: { status: "succeeded", blockTime: { gte: FROM } }, maxSupportedTransactionVersion: 1, encoding: "jsonParsed", ...(tok ? { paginationToken: tok } : {}) }]); const d = r?.data || []; rows += d.length;
    for (const tx of d) { const m = tx.meta; if (!m || m.err) continue; nTx++; lastT = tx.blockTime; const ks = tx.transaction?.message?.accountKeys || [], keys = ks.map((k) => (typeof k === "string" ? k : k.pubkey)), wi = keys.indexOf(W), isS = wi >= 0 && ks[wi]?.signer; if (isS) signed++;
      const dd = new Map(); for (const b of m.preTokenBalances || []) if (b.owner === W) dd.set(b.mint, (dd.get(b.mint) || 0) - Number(b.uiTokenAmount.uiAmount || 0)); for (const b of m.postTokenBalances || []) if (b.owner === W) dd.set(b.mint, (dd.get(b.mint) || 0) + Number(b.uiTokenAmount.uiAmount || 0));
      let sol = wi >= 0 ? (m.postBalances[wi] - m.preBalances[wi]) / 1e9 : 0; if (dd.has(WSOL)) sol += dd.get(WSOL); const mv = [...dd].filter(([k, v]) => k !== WSOL && Math.abs(v) > 1e-9);
      if (!mv.length) { for (const ix of tx.transaction?.message?.instructions || []) if (ix.program === "system" && ix.parsed?.type === "transfer") { const i = ix.parsed.info, v = Number(i.lamports) / 1e9; if (v < 0.02) continue; if (i.source === W) add(sent, i.destination, v, tx.blockTime); else if (i.destination === W) add(got, i.source, v, tx.blockTime); } continue; }
      if (mv.length !== 1 || !isS) continue; const [mint, v] = mv[0], c = coins.get(mint) || coins.set(mint, { inS: 0, outS: 0, t1: null, nb: 0, ns: 0 }).get(mint); if (v > 0 && sol < -0.0005) { c.inS -= sol; c.nb++; c.t1 = c.t1 == null ? tx.blockTime : Math.min(c.t1, tx.blockTime); } else if (v < 0 && sol > 0.0005) { c.outS += sol; c.ns++; } }
    tok = r?.paginationToken; if (!tok || !d.length) break; }
  const bought = [...coins].filter(([, c]) => c.nb > 0), ov = bought.filter(([m]) => JACK.has(m)), before = ov.filter(([m, c]) => c.t1 <= JACK.get(m)), lead = before.map(([m, c]) => JACK.get(m) - c.t1).sort((x, y) => x - y);
  const sumIn = bought.reduce((s, [, c]) => s + c.inS, 0), sumOut = bought.reduce((s, [, c]) => s + c.outS, 0), oIn = ov.reduce((s, [, c]) => s + c.inS, 0), oOut = ov.reduce((s, [, c]) => s + c.outS, 0), nIn = sumIn - oIn, nOut = sumOut - oOut;
  const acct = await rpc("getBalance", [W]);
  console.log(`\n=== ${KNOWN.get(W)} ${W} · balance ${f((acct?.value || 0) / 1e9)} SOL · ${nTx} txs read${cut ? " (TIME CUT at " + UK(lastT) + ")" : ""}${lastT ? ", back to " + UK(lastT) : ""} · signed itself ${signed}`);
  console.log(`  coins it bought ${bought.length} · ALSO bought by Jack ${ov.length} = ${bought.length ? Math.round((100 * ov.length) / bought.length) : "—"}% of ITS coins (reverse) · = ${jackIn ? Math.round((100 * ov.length) / jackIn) : "—"}% of JACK's coins (coverage) · bought before Jack's first buy on ${before.length} (median lead ${lead.length ? lead[Math.floor(lead.length / 2)] : "—"}s)`);
  console.log(`  result on Jack's coins: ${f(oIn, 1)} SOL in → ${f(oOut, 1)} out = ${oOut - oIn >= 0 ? "+" : ""}${f(oOut - oIn, 1)} SOL · on its OTHER coins: ${f(nIn, 1)} → ${f(nOut, 1)} = ${nOut - nIn >= 0 ? "+" : ""}${f(nOut - nIn, 1)} SOL`);
  const tl = (m) => [...m].sort((x, y) => y[1].sol - x[1].sol).slice(0, 7).map(([k, x]) => `${k}${KNOWN.has(k) ? " <<" + KNOWN.get(k) + ">>" : ""} ${f(x.sol)} SOL in ${x.n} (${UK(x.t0)}${x.n > 1 ? " → " + UK(x.t1) : ""})`).join("\n      ");
  console.log(`  SOL RECEIVED by plain transfer from ${got.size}:\n      ${tl(got) || "none"}`); console.log(`  SOL SENT by plain transfer to ${sent.size}:\n      ${tl(sent) || "none"}`);
  for (const [k, x] of got) links.push([k, W, x.sol, x.n]); for (const [k, x] of sent) links.push([W, k, x.sol, x.n]); }
const cnt = new Map(); for (const [from, to, sol] of links) for (const [k, other] of [[from, to], [to, from]]) if (!WS.includes(k)) { const x = cnt.get(k) || cnt.set(k, { w: new Set(), sol: 0 }).get(k); x.w.add(other); x.sol += sol; }
console.log("\nADDRESSES THAT SEND TO / RECEIVE FROM 2 OR MORE OF THESE WALLETS (shared funder or collector):"); for (const [k, x] of [...cnt].filter(([, x]) => x.w.size >= 2).sort((p, q) => q[1].w.size - p[1].w.size || q[1].sol - p[1].sol).slice(0, 15)) console.log(`  ${k}${KNOWN.has(k) ? " <<" + KNOWN.get(k) + ">>" : ""} — linked to ${x.w.size} of them, ${f(x.sol)} SOL: ${[...x.w].map((w) => KNOWN.get(w)).join(", ")}`);
console.log("DIRECT transfers between the listed wallets: " + (links.filter(([p, q]) => WS.includes(p) && WS.includes(q)).map(([p, q, s]) => `${KNOWN.get(p)}→${KNOWN.get(q)} ${f(s)}`).join(" · ") || "none"));
console.log(`\nrpc calls ${calls} · full rows ${rows} · ${Math.round((Date.now() - T0) / 1000)}s`);
