# Changelog

## [1.24.0](https://github.com/VoMinhKhoii/Kallo/compare/v1.23.0...v1.24.0) (2027-01-02)


### Features

* add Kallo Filled icons and an evenly spaced floating tab bar ([#829](https://github.com/VoMinhKhoii/Kallo/issues/829)) ([b733291](https://github.com/VoMinhKhoii/Kallo/commit/b733291fca66bdf89e6815480cb51eee26cd913a))
* add paid voice meal drafts with Gemini Transcribe ([#823](https://github.com/VoMinhKhoii/Kallo/issues/823)) ([3e99286](https://github.com/VoMinhKhoii/Kallo/commit/3e992860362dbba370977c4a73f53876bbddc261))
* **billing:** open the paywall from the microphone for free accounts ([#852](https://github.com/VoMinhKhoii/Kallo/issues/852)) ([6b590bc](https://github.com/VoMinhKhoii/Kallo/commit/6b590bc889abe8f6a044d58a6f611b6de221f076))
* **seo:** compare a large falafel wrap with and without spreads ([#827](https://github.com/VoMinhKhoii/Kallo/issues/827)) ([0ee3cf4](https://github.com/VoMinhKhoii/Kallo/commit/0ee3cf49cdc85e39f842d08369d2c126f462f826))
* **seo:** compare adult BMI across Korea, Malaysia and Singapore ([#836](https://github.com/VoMinhKhoii/Kallo/issues/836)) ([862aaa0](https://github.com/VoMinhKhoii/Kallo/commit/862aaa04348da2dcd17ea094a9a87618538071e2))
* **web:** give the signed-in app one type scale ([#853](https://github.com/VoMinhKhoii/Kallo/issues/853)) ([ddab393](https://github.com/VoMinhKhoii/Kallo/commit/ddab3939847041cb4c2b07363ff565ad88bffba2))


### Bug Fixes

* **account:** let the deletion retry run without an approval ([#834](https://github.com/VoMinhKhoii/Kallo/issues/834)) ([c63bfc1](https://github.com/VoMinhKhoii/Kallo/commit/c63bfc18131ea040fe2e30baa300fa723d1f307c))
* **billing:** mark Premium only in the composer's mode menu ([#837](https://github.com/VoMinhKhoii/Kallo/issues/837)) ([f43eca6](https://github.com/VoMinhKhoii/Kallo/commit/f43eca6f0fa7df4fe25782c5ad4b9a2956c3b098))
* **billing:** open voice to every Premium account ([#855](https://github.com/VoMinhKhoii/Kallo/issues/855)) ([98229ed](https://github.com/VoMinhKhoii/Kallo/commit/98229ede4036ce2019857e039036e72965e6fe4d))
* **dashboard:** show the weight card on the 31st ([#846](https://github.com/VoMinhKhoii/Kallo/issues/846)) ([f979140](https://github.com/VoMinhKhoii/Kallo/commit/f979140ee076e8f36f3181ac14fc17ef7c714b84))
* **deps:** patch CVE-2026-162250, 162251, 162252 and 162253 ([#825](https://github.com/VoMinhKhoii/Kallo/issues/825)) ([60fb2fb](https://github.com/VoMinhKhoii/Kallo/commit/60fb2fb37193fbd5fe9303ab6c05d821e2759561))
* **email:** make codes readable in Gmail and link launch posts ([#831](https://github.com/VoMinhKhoii/Kallo/issues/831)) ([c07fb2f](https://github.com/VoMinhKhoii/Kallo/commit/c07fb2f53284e129d01ad352b0d147a1f98a1a37))
* **email:** set button labels in the system font ([#832](https://github.com/VoMinhKhoii/Kallo/issues/832)) ([43c68e9](https://github.com/VoMinhKhoii/Kallo/commit/43c68e95d3f46b4cdeaaf272c777b841d2019ed1))
* restore one vCPU and request-based billing on Cloud Run ([#854](https://github.com/VoMinhKhoii/Kallo/issues/854)) ([ce9d62c](https://github.com/VoMinhKhoii/Kallo/commit/ce9d62cda3d7fe78e21e61235b9c3da18f05db11))
* **web:** send /vn links to the Vietnamese site ([#833](https://github.com/VoMinhKhoii/Kallo/issues/833)) ([ccc95bb](https://github.com/VoMinhKhoii/Kallo/commit/ccc95bb49052f4fa47c218c20ea2194c9de76389))

## [1.23.0](https://github.com/VoMinhKhoii/Kallo/compare/v1.22.0...v1.23.0) (2026-12-29)


### Features

* **ai:** configure the full meal reader from the v3 rollout ([#741](https://github.com/VoMinhKhoii/Kallo/issues/741)) ([afa367f](https://github.com/VoMinhKhoii/Kallo/commit/afa367fcaaf0c2adff784014d9d3514f7fa42a48))
* **ai:** fall back to Haiku on Vertex before Gemini ([#562](https://github.com/VoMinhKhoii/Kallo/issues/562)) ([1dd8573](https://github.com/VoMinhKhoii/Kallo/commit/1dd8573c1c791a0807160b7d7b0f059d876872b8))
* **ai:** hold each meal near a plain Sonnet read ([#576](https://github.com/VoMinhKhoii/Kallo/issues/576)) ([c4d2275](https://github.com/VoMinhKhoii/Kallo/commit/c4d22754a15b61bc7e98f8848d4ccc9ef76f3a91))
* **ai:** raise the daily AI limit to $50 and warn before it trips ([#780](https://github.com/VoMinhKhoii/Kallo/issues/780)) ([c561508](https://github.com/VoMinhKhoii/Kallo/commit/c561508199c92883bf0eadac4e26d5015b0b2e8f))
* **ai:** read a typed meal with one Opus call ([#681](https://github.com/VoMinhKhoii/Kallo/issues/681)) ([df919be](https://github.com/VoMinhKhoii/Kallo/commit/df919be9581d5d1b40b61918873c9eda6a0f94ca))
* **ai:** screen typed meals for prompt injection ([#774](https://github.com/VoMinhKhoii/Kallo/issues/774)) ([e8dfccc](https://github.com/VoMinhKhoii/Kallo/commit/e8dfcccfae9ce1b3be28a94b0a397b9b6a21a3a7))
* **api:** let the weight summary reach back up to 371 days ([#807](https://github.com/VoMinhKhoii/Kallo/issues/807)) ([9b60d7f](https://github.com/VoMinhKhoii/Kallo/commit/9b60d7f1bc34e45add60fd1f83af9cb05b456435))
* **auth:** add Continue with Apple to the web sign-in dialog ([#640](https://github.com/VoMinhKhoii/Kallo/issues/640)) ([cde27ef](https://github.com/VoMinhKhoii/Kallo/commit/cde27ef99a20846f7d2db046db7aaad072b790fe))
* **circle:** open https invite links in the iOS and Android apps ([#649](https://github.com/VoMinhKhoii/Kallo/issues/649)) ([5d5bfdd](https://github.com/VoMinhKhoii/Kallo/commit/5d5bfddae53a8d20051f1dec64cdf33e6830f00c))
* **docs:** add a guide for switching from another calorie app ([#602](https://github.com/VoMinhKhoii/Kallo/issues/602)) ([b4a3f5d](https://github.com/VoMinhKhoii/Kallo/commit/b4a3f5d832e2f09dc0faf064cf8f73ca37542b5d))
* **email:** send through Amazon SES first ([#782](https://github.com/VoMinhKhoii/Kallo/issues/782)) ([9b3d99e](https://github.com/VoMinhKhoii/Kallo/commit/9b3d99e22fe687f1e1118a86d7133c18625bf1cb))
* **email:** unify transactional layouts and honor profile language ([#738](https://github.com/VoMinhKhoii/Kallo/issues/738)) ([1f01829](https://github.com/VoMinhKhoii/Kallo/commit/1f018296eb2f349d2c4ad75ac923f012d876c96e))
* **ios:** adapt the app to iPhone Duo ([#595](https://github.com/VoMinhKhoii/Kallo/issues/595)) ([6eba16a](https://github.com/VoMinhKhoii/Kallo/commit/6eba16a03f6ffd64d1ee8de9feca6931e3189df5))
* **ios:** follow the phone's light or dark mode, with no theme setting ([#633](https://github.com/VoMinhKhoii/Kallo/issues/633)) ([ae617dc](https://github.com/VoMinhKhoii/Kallo/commit/ae617dc5edb00fabd7d190e484704b244f726eea))
* **ios:** give the app icon Liquid Glass edges ([#634](https://github.com/VoMinhKhoii/Kallo/issues/634)) ([ff390de](https://github.com/VoMinhKhoii/Kallo/commit/ff390deeb61e0dfc56eaf41db875695f6d28ba95))
* **ios:** home-screen Today widget in small, medium and large ([#553](https://github.com/VoMinhKhoii/Kallo/issues/553)) ([4c36125](https://github.com/VoMinhKhoii/Kallo/commit/4c3612551001c2234281b1d999d3080838471dbc))
* **ios:** meal reminder buttons, the Today close action, and asking for push at the first meal ([#551](https://github.com/VoMinhKhoii/Kallo/issues/551)) ([fdbdd1b](https://github.com/VoMinhKhoii/Kallo/commit/fdbdd1ba69552f31c3dcb3b04ed0c331d8684185))
* **landing:** bring back the waitlist and drop the App Store button ([#593](https://github.com/VoMinhKhoii/Kallo/issues/593)) ([a7741c6](https://github.com/VoMinhKhoii/Kallo/commit/a7741c67319dbcc15acdacfe9d971c6fadee3f5b))
* **landing:** link each demo to the page that explains it, add a label scanning help page ([#575](https://github.com/VoMinhKhoii/Kallo/issues/575)) ([f60475e](https://github.com/VoMinhKhoii/Kallo/commit/f60475e107fd4bee67ea376d0cdea82368d10266))
* **landing:** paint the footer as Monet's field at night ([#775](https://github.com/VoMinhKhoii/Kallo/issues/775)) ([7af3503](https://github.com/VoMinhKhoii/Kallo/commit/7af35037a2c30547a1ed55ab9cc71a32b3f970cb))
* **landing:** redesign the landing page and speed up first paint ([#572](https://github.com/VoMinhKhoii/Kallo/issues/572)) ([3510543](https://github.com/VoMinhKhoii/Kallo/commit/351054334f0a107f2042a64a17ee9624f7be9bec))
* **landing:** say the waitlist button notifies you when iOS ships ([#596](https://github.com/VoMinhKhoii/Kallo/issues/596)) ([dd10e8f](https://github.com/VoMinhKhoii/Kallo/commit/dd10e8f47f7147c0b4ccf0be657756b7487a7570))
* **language:** one language per account, followed by the app and the web ([#627](https://github.com/VoMinhKhoii/Kallo/issues/627)) ([c25e069](https://github.com/VoMinhKhoii/Kallo/commit/c25e06976a4ad187f98ba15968445f21220332e4))
* **launch:** launch engine, email provider fallback with SES, editable emails ([#680](https://github.com/VoMinhKhoii/Kallo/issues/680)) ([2599cb6](https://github.com/VoMinhKhoii/Kallo/commit/2599cb62d463965f2088fa17f96576b9052b2640))
* **launch:** update landing downloads and bilingual email actions ([#757](https://github.com/VoMinhKhoii/Kallo/issues/757)) ([820d35d](https://github.com/VoMinhKhoii/Kallo/commit/820d35dcb4f7c435581f3c563a3f4ece66212047))
* let people skip a day Kallo asks them to confirm ([#812](https://github.com/VoMinhKhoii/Kallo/issues/812)) ([1f83548](https://github.com/VoMinhKhoii/Kallo/commit/1f8354822f1bb3d4fe23e5223aab9896042b6da2))
* **logging:** align saved meal cards and move cheat meal removal into the menu ([#723](https://github.com/VoMinhKhoii/Kallo/issues/723)) ([9977ff1](https://github.com/VoMinhKhoii/Kallo/commit/9977ff17b2fc7ff29c569d56dc9353d857b28761))
* **logging:** support fractional serving steps in scan and edit meal ([#645](https://github.com/VoMinhKhoii/Kallo/issues/645)) ([7c11b1b](https://github.com/VoMinhKhoii/Kallo/commit/7c11b1b8a4f3721e8e368ab37443d49a0bda32e1))
* **mobile:** add the Today home-screen widget on Android ([#648](https://github.com/VoMinhKhoii/Kallo/issues/648)) ([f83d2fc](https://github.com/VoMinhKhoii/Kallo/commit/f83d2fcc878c0cc2431168d262c401da5c5ed3d1))
* **mobile:** give every menu the composer's look ([#805](https://github.com/VoMinhKhoii/Kallo/issues/805)) ([272b3fb](https://github.com/VoMinhKhoii/Kallo/commit/272b3fb3a761b4afaee1591ccc20475ada40ae8d))
* **mobile:** give Nutrition the approved top ([#806](https://github.com/VoMinhKhoii/Kallo/issues/806)) ([290c936](https://github.com/VoMinhKhoii/Kallo/commit/290c936bc3c56419d51bc880b7601a316de577cc))
* **mobile:** grow the sent message while it is held ([#554](https://github.com/VoMinhKhoii/Kallo/issues/554)) ([b9848f4](https://github.com/VoMinhKhoii/Kallo/commit/b9848f4e8af52d8ce38703cf9060e17e270f73f7))
* **mobile:** one 500ms hold menu for the sent message and the meal cards ([#559](https://github.com/VoMinhKhoii/Kallo/issues/559)) ([9ed99f0](https://github.com/VoMinhKhoii/Kallo/commit/9ed99f0d9548d4c750a3c441d5c5dcef37e4938c))
* **mobile:** open in English until the user picks Vietnamese ([#587](https://github.com/VoMinhKhoii/Kallo/issues/587)) ([1ab46e1](https://github.com/VoMinhKhoii/Kallo/commit/1ab46e11d9a2e34afdb780b3b2395dbcd5d5a0e1))
* **mobile:** open the ways to log from a menu on the composer's + ([#804](https://github.com/VoMinhKhoii/Kallo/issues/804)) ([8bdb010](https://github.com/VoMinhKhoii/Kallo/commit/8bdb01031c52f29a3acd09c03f0e9fddb15ca2ae))
* **mobile:** push notifications on Android ([#767](https://github.com/VoMinhKhoii/Kallo/issues/767)) ([b86df57](https://github.com/VoMinhKhoii/Kallo/commit/b86df57f652a0729518597d1ac1b954d4b22175c))
* **mobile:** put weight and days on target under one Month / 90 days switch ([#803](https://github.com/VoMinhKhoii/Kallo/issues/803)) ([23225cd](https://github.com/VoMinhKhoii/Kallo/commit/23225cd209ae03d7101e652216de5775023f9792))
* **mobile:** skip a day Home asks to confirm ([#813](https://github.com/VoMinhKhoii/Kallo/issues/813)) ([19ecfa4](https://github.com/VoMinhKhoii/Kallo/commit/19ecfa44d453a489dd4f7c2aefea984861b833bb))
* **nutrition:** fit micronutrient targets to the book, body weight and calories ([#589](https://github.com/VoMinhKhoii/Kallo/issues/589)) ([c79ac7d](https://github.com/VoMinhKhoii/Kallo/commit/c79ac7dfffca4bc689a7cd680bee1b2c384168d6))
* open localized meal logging links in the mobile apps ([#719](https://github.com/VoMinhKhoii/Kallo/issues/719)) ([1577e24](https://github.com/VoMinhKhoii/Kallo/commit/1577e24d09102c334ee22b9bf72d5afbfdced97e))
* **plain-read:** size rice by the person's bowl, count only their share ([#624](https://github.com/VoMinhKhoii/Kallo/issues/624)) ([a171d67](https://github.com/VoMinhKhoii/Kallo/commit/a171d678dd7b8ad601aff5496a03d4238a56b404))
* **portion:** count whole dishes, and read half and counted bowls ([#623](https://github.com/VoMinhKhoii/Kallo/issues/623)) ([f77eb5e](https://github.com/VoMinhKhoii/Kallo/commit/f77eb5e70d2624e5f62d417ebee433e3757d27ab))
* **privacy:** ask about Circle sharing on first save and clarify AI consent ([#732](https://github.com/VoMinhKhoii/Kallo/issues/732)) ([7d0037f](https://github.com/VoMinhKhoii/Kallo/commit/7d0037fb2973e869163739db57d16b21a98b4ea1))
* **push:** offer notifications when the dashboard first opens ([#783](https://github.com/VoMinhKhoii/Kallo/issues/783)) ([77c6f45](https://github.com/VoMinhKhoii/Kallo/commit/77c6f45ad17ce087c749550d12dee050c89bd52e))
* **push:** send push notifications to Android ([#764](https://github.com/VoMinhKhoii/Kallo/issues/764)) ([60b8bec](https://github.com/VoMinhKhoii/Kallo/commit/60b8beced687435897e688c18703ce133a169904))
* **reminders:** meal reminder pushes, and close today with "I've eaten enough" ([#550](https://github.com/VoMinhKhoii/Kallo/issues/550)) ([b550afc](https://github.com/VoMinhKhoii/Kallo/commit/b550afcb3e6de6f964fb1a0177f34e2f4fe5f2b8))
* **reminders:** the team's reminder lines, with the person's name ([#616](https://github.com/VoMinhKhoii/Kallo/issues/616)) ([6851497](https://github.com/VoMinhKhoii/Kallo/commit/68514977d56046929da48862cc29f9624c6bccf1))
* **review:** count the fix PRs the review guardrail watches ([#748](https://github.com/VoMinhKhoii/Kallo/issues/748)) ([6298c2a](https://github.com/VoMinhKhoii/Kallo/commit/6298c2abb9bf16092fe3c08d5ffe16a10e7b748a))
* roll out meal pipeline v3 by stable user bucket ([#734](https://github.com/VoMinhKhoii/Kallo/issues/734)) ([a43ce57](https://github.com/VoMinhKhoii/Kallo/commit/a43ce5711bd8be2e35238e141529357154707d43))
* **scan:** read labels, menus and cans in one Nutrition photo mode ([#650](https://github.com/VoMinhKhoii/Kallo/issues/650)) ([fcef27d](https://github.com/VoMinhKhoii/Kallo/commit/fcef27ddff2d726ca122a584028f1753bde843e7))
* **scan:** redesign the web scan dialog and fix the laptop barcode camera ([#663](https://github.com/VoMinhKhoii/Kallo/issues/663)) ([e4537fe](https://github.com/VoMinhKhoii/Kallo/commit/e4537fe37dd85d69d536370636900504da39aa23))
* **seo:** add "Kallo vs Cal AI" and "Kallo vs MyFitnessPal" pages ([#585](https://github.com/VoMinhKhoii/Kallo/issues/585)) ([c6f5540](https://github.com/VoMinhKhoii/Kallo/commit/c6f5540401ce3f3377f88bff2e864a7128f6530b))
* **seo:** add a "Cal AI alternatives" page ([#583](https://github.com/VoMinhKhoii/Kallo/issues/583)) ([88064ee](https://github.com/VoMinhKhoii/Kallo/commit/88064ee91f85c7fbd05a330af61e1bd235103f38))
* **seo:** add a "MyFitnessPal alternatives" page ([#584](https://github.com/VoMinhKhoii/Kallo/issues/584)) ([db321b2](https://github.com/VoMinhKhoii/Kallo/commit/db321b2f3ea294bc67216789217b7dae1126ec1c))
* **seo:** answer breakfast burrito nutrition and gyro fries queries ([#722](https://github.com/VoMinhKhoii/Kallo/issues/722)) ([dd33373](https://github.com/VoMinhKhoii/Kallo/commit/dd3337318ce6640fcbaca5c963bf03cec5e12246))
* **seo:** answer portion questions for cơm tấm, coffee and lasagna ([#754](https://github.com/VoMinhKhoii/Kallo/issues/754)) ([a1d3205](https://github.com/VoMinhKhoii/Kallo/commit/a1d3205c469cda94d0aadbf1565b5bb24401a539))
* **seo:** answer portion questions on five food pages ([#745](https://github.com/VoMinhKhoii/Kallo/issues/745)) ([798c45d](https://github.com/VoMinhKhoii/Kallo/commit/798c45d655cea81482b0fb9710d580f8d7e6898b))
* **seo:** answer Vietnamese bowl and plate calorie questions ([#733](https://github.com/VoMinhKhoii/Kallo/issues/733)) ([a81cde5](https://github.com/VoMinhKhoii/Kallo/commit/a81cde517e8e0aa4fac1f434c86fe8a7d9d3c3d9))
* **seo:** compare one slice of avocado toast with and without oil ([#791](https://github.com/VoMinhKhoii/Kallo/issues/791)) ([a8ebca3](https://github.com/VoMinhKhoii/Kallo/commit/a8ebca3d14b60ed3fa8b714cbd8ac2a4ad56717e))
* **seo:** estimate three fried eggs with and without oil ([#779](https://github.com/VoMinhKhoii/Kallo/issues/779)) ([fe8223b](https://github.com/VoMinhKhoii/Kallo/commit/fe8223b00e9c13d0d4e5e0b0a70ac6fc35bec897))
* **seo:** five more Vietnamese food calorie pages ([#682](https://github.com/VoMinhKhoii/Kallo/issues/682)) ([65c42e1](https://github.com/VoMinhKhoii/Kallo/commit/65c42e145092e80d5525a3b847685630add11676))
* **seo:** give portions for fried eggs, ribs and bánh khọt ([#743](https://github.com/VoMinhKhoii/Kallo/issues/743)) ([d5f13e6](https://github.com/VoMinhKhoii/Kallo/commit/d5f13e65087af108881852ca17a5aeee4359988d))
* **seo:** highlight four rice meals in the thịt kho trứng title ([#818](https://github.com/VoMinhKhoii/Kallo/issues/818)) ([7df5e7e](https://github.com/VoMinhKhoii/Kallo/commit/7df5e7e422ea5ae36d6073687cf9d31fe0e3ac48))
* **seo:** let people download the meal calorie data ([#601](https://github.com/VoMinhKhoii/Kallo/issues/601)) ([babc163](https://github.com/VoMinhKhoii/Kallo/commit/babc163051e08297641904060ec4a14872add902))
* **seo:** link dishes named in food page meals to their own pages ([#628](https://github.com/VoMinhKhoii/Kallo/issues/628)) ([4a1a46f](https://github.com/VoMinhKhoii/Kallo/commit/4a1a46fdcbbec469ddf19319536ea3c9c61af58a))
* **seo:** link food pages, calculators, data page and docs to each other ([#558](https://github.com/VoMinhKhoii/Kallo/issues/558)) ([f661b14](https://github.com/VoMinhKhoii/Kallo/commit/f661b14e85ed7eb9f1cd0118ce17d6b586250f03))
* **seo:** list food pages near the top of Google first; Asian BMI title ([#620](https://github.com/VoMinhKhoii/Kallo/issues/620)) ([19b561c](https://github.com/VoMinhKhoii/Kallo/commit/19b561c6836654ebd3ba931fe81069aa87af5baf))
* **seo:** Markdown for every public page, the 30-day offer instead of "free in beta", and a robots Content-Signal ([#644](https://github.com/VoMinhKhoii/Kallo/issues/644)) ([2977d75](https://github.com/VoMinhKhoii/Kallo/commit/2977d75d99b222669581b7c5e713c54653ab0ce1))
* **seo:** show Greek yogurt parfait nutrition with half the granola ([#772](https://github.com/VoMinhKhoii/Kallo/issues/772)) ([fc2a96d](https://github.com/VoMinhKhoii/Kallo/commit/fc2a96de0a5393b6c120292cdbaa684c646b15bb))
* **seo:** show mì Quảng gà calories with half a sesame cracker ([#756](https://github.com/VoMinhKhoii/Kallo/issues/756)) ([76cc285](https://github.com/VoMinhKhoii/Kallo/commit/76cc285bb2c33fd57e1032c211897060dbb17c9e))
* **seo:** show portions for mac and cheese, bún riêu and bánh mì chảo ([#762](https://github.com/VoMinhKhoii/Kallo/issues/762)) ([4844665](https://github.com/VoMinhKhoii/Kallo/commit/484466566da73e8147c09ce526ea8be7c9c62a5c))
* **seo:** split daily protein across two to five meals ([#811](https://github.com/VoMinhKhoii/Kallo/issues/811)) ([a8ce3f8](https://github.com/VoMinhKhoii/Kallo/commit/a8ce3f8e74536bf6bc5ec2e7952c43684b3d5905))
* **seo:** weekly SEO build, week of 2026-12-07 ([#683](https://github.com/VoMinhKhoii/Kallo/issues/683)) ([3f19e00](https://github.com/VoMinhKhoii/Kallo/commit/3f19e0038c1c360afe03ad0ce522f4b0833544fb))
* **seo:** weekly SEO build, week of 2026-12-07 (from Thursday) ([#698](https://github.com/VoMinhKhoii/Kallo/issues/698)) ([264c48f](https://github.com/VoMinhKhoii/Kallo/commit/264c48f2d259c81bd6a792630edc163b60609515))
* **seo:** weekly SEO build, week of 2026-12-07 (from Wednesday) ([#693](https://github.com/VoMinhKhoii/Kallo/issues/693)) ([9a04993](https://github.com/VoMinhKhoii/Kallo/commit/9a049934cfdf7939d55b4add8ab7cf93827204b7))
* **web:** neutral fills for the Graphite dark theme ([#548](https://github.com/VoMinhKhoii/Kallo/issues/548)) ([b047f2f](https://github.com/VoMinhKhoii/Kallo/commit/b047f2f73a0b55ca2237be1b8f4e7f620aa75172))
* **web:** size icons by role, reply field above the thread, border-only field focus ([#547](https://github.com/VoMinhKhoii/Kallo/issues/547)) ([048c06c](https://github.com/VoMinhKhoii/Kallo/commit/048c06cdb7979547976cd286b4afa9d3d0f90ecd))
* write dates and start the week the way the person's country does ([#786](https://github.com/VoMinhKhoii/Kallo/issues/786)) ([cfba401](https://github.com/VoMinhKhoii/Kallo/commit/cfba401e6bc85a3f7b1c7c6ec46f3fd4bf3a48ed))


### Bug Fixes

* **ai:** count a dish's cooking oil once and ship pure oil at its table fat ([#636](https://github.com/VoMinhKhoii/Kallo/issues/636)) ([b2999fb](https://github.com/VoMinhKhoii/Kallo/commit/b2999fb829d03431d8c56646bc476cfe2f3ee8f0))
* **ai:** give the same meal the same answer on Gemini ([#567](https://github.com/VoMinhKhoii/Kallo/issues/567)) ([7de922b](https://github.com/VoMinhKhoii/Kallo/commit/7de922b372cc8d8d97dea0d0c3b6e7fa5936c5a8))
* **ai:** hold what the user typed in code and cover weighed meals with the plain read ([#586](https://github.com/VoMinhKhoii/Kallo/issues/586)) ([57c569c](https://github.com/VoMinhKhoii/Kallo/commit/57c569c20a9f671f2253bf6a5dbadfc228960521))
* **ai:** keep a dish's parts off the whole dish's row ([#637](https://github.com/VoMinhKhoii/Kallo/issues/637)) ([2580050](https://github.com/VoMinhKhoii/Kallo/commit/25800507c03faaa2563a23eb184373fa1d8ab715))
* **ai:** keep forwarding meal traces when stdout stalls ([#737](https://github.com/VoMinhKhoii/Kallo/issues/737)) ([2b2254b](https://github.com/VoMinhKhoii/Kallo/commit/2b2254b46c2fd02045b862b549fc4ce758855c2a))
* **ai:** read a dish servedMassG of 0 as no weight in Claude answers ([#557](https://github.com/VoMinhKhoii/Kallo/issues/557)) ([20d5358](https://github.com/VoMinhKhoii/Kallo/commit/20d535873bdb7f0af3b3a5361ecd4e348c4ec6bc))
* **ai:** save the owner of unmatched foods and the running commit ([#798](https://github.com/VoMinhKhoii/Kallo/issues/798)) ([e8adc4b](https://github.com/VoMinhKhoii/Kallo/commit/e8adc4bb191b1e3306ac3ca58d4f1a1d09f5c158))
* **ai:** size a vessel dish for every vessel the user counted ([#591](https://github.com/VoMinhKhoii/Kallo/issues/591)) ([01b29d7](https://github.com/VoMinhKhoii/Kallo/commit/01b29d7634fbe56511f5ef1b6a952cd3ee048cf3))
* **ai:** split counted dishes and burgers into their parts ([#590](https://github.com/VoMinhKhoii/Kallo/issues/590)) ([58f2c48](https://github.com/VoMinhKhoii/Kallo/commit/58f2c482c6debaa596393321c31d491837b6b7fc))
* **ai:** stop bad Gemini values from failing the whole meal ([#566](https://github.com/VoMinhKhoii/Kallo/issues/566)) ([052561a](https://github.com/VoMinhKhoii/Kallo/commit/052561a6e63f3091eecf27e866b7e424db37db39))
* **ai:** stop Call 2 answers from dropping foods ([#563](https://github.com/VoMinhKhoii/Kallo/issues/563)) ([fd08767](https://github.com/VoMinhKhoii/Kallo/commit/fd08767a5a5cb3c43978afa1f7c6b4070adc5de6))
* **android:** full-size icon, no session in backups, and a CI build ([#766](https://github.com/VoMinhKhoii/Kallo/issues/766)) ([694f1b0](https://github.com/VoMinhKhoii/Kallo/commit/694f1b01f133751761287e9664c2e9e0b9b95ab4))
* **android:** keep the barcode scanner available in release builds ([#707](https://github.com/VoMinhKhoii/Kallo/issues/707)) ([9a9d363](https://github.com/VoMinhKhoii/Kallo/commit/9a9d36361b195a627bb1c514f4633b3a20bf7481))
* **auth:** keep App Review demo sign-in and bump iOS to 1.0.2 ([#565](https://github.com/VoMinhKhoii/Kallo/issues/565)) ([00936e6](https://github.com/VoMinhKhoii/Kallo/commit/00936e677e56d86c64c7a17f3445894670137802))
* **auth:** let a failed or silent sign-in check recover ([#689](https://github.com/VoMinhKhoii/Kallo/issues/689)) ([16fefbd](https://github.com/VoMinhKhoii/Kallo/commit/16fefbd6e05715a04c0cdb83c3e4a53228d25c6d))
* **auth:** open onboarding for email sign-ups with a slow code ([#809](https://github.com/VoMinhKhoii/Kallo/issues/809)) ([b4284be](https://github.com/VoMinhKhoii/Kallo/commit/b4284bee586e01f43b638e2cd35b258be9c92530))
* **auth:** retry a timed-out signing key preload once at boot ([#731](https://github.com/VoMinhKhoii/Kallo/issues/731)) ([3ef7247](https://github.com/VoMinhKhoii/Kallo/commit/3ef72474a95088b140bdbabe9c036dd99953a23a))
* **auth:** share cold signing key loads across signed-in requests ([#727](https://github.com/VoMinhKhoii/Kallo/issues/727)) ([862a364](https://github.com/VoMinhKhoii/Kallo/commit/862a364c70a11b70429ec659d2ead25f622c449b))
* **auth:** share held signing keys across bundles; trace DB queries ([#604](https://github.com/VoMinhKhoii/Kallo/issues/604)) ([60fff94](https://github.com/VoMinhKhoii/Kallo/commit/60fff94dca85e6d33b1f982b03ec22e1728f2b40))
* **auth:** sign out only this browser on web, not every device ([#578](https://github.com/VoMinhKhoii/Kallo/issues/578)) ([33ab997](https://github.com/VoMinhKhoii/Kallo/commit/33ab997e12019a917e45f3056d78d57f9ec6f7a8))
* **auth:** stop Send code from getting stuck on the security check ([#686](https://github.com/VoMinhKhoii/Kallo/issues/686)) ([794a44e](https://github.com/VoMinhKhoii/Kallo/commit/794a44e0f56cfd4d89be7f1e425cbbb6b0c517c0))
* **card-index:** retry a failed load on the next request, not on a timer ([#556](https://github.com/VoMinhKhoii/Kallo/issues/556)) ([94bfcb0](https://github.com/VoMinhKhoii/Kallo/commit/94bfcb0a99a898d1853b36ce34cb78bb3ff3596a))
* **circle:** confirm friend actions and standardize group selection ([#740](https://github.com/VoMinhKhoii/Kallo/issues/740)) ([80e71f3](https://github.com/VoMinhKhoii/Kallo/commit/80e71f3fec8a90f19f9c33380670ca48e065b9e9))
* **circle:** keep a post's kcal on one line and give the thread more room ([#549](https://github.com/VoMinhKhoii/Kallo/issues/549)) ([62b97c2](https://github.com/VoMinhKhoii/Kallo/commit/62b97c2decefa6136be595006512e12f29b348fe))
* **circle:** keep read receipts accurate and previews intact ([#709](https://github.com/VoMinhKhoii/Kallo/issues/709)) ([90b5e5d](https://github.com/VoMinhKhoii/Kallo/commit/90b5e5d3917210dd4b18e6629ffb57df94253942))
* **circle:** store whether a meal was logged for a past day ([#656](https://github.com/VoMinhKhoii/Kallo/issues/656)) ([43f0d8d](https://github.com/VoMinhKhoii/Kallo/commit/43f0d8d85693b4d9b3e92c844dcde7a1d1939a0b))
* **circle:** tidy the share-a-meal sheet ([#569](https://github.com/VoMinhKhoii/Kallo/issues/569)) ([d52811c](https://github.com/VoMinhKhoii/Kallo/commit/d52811ce1fda2ef3864a9d4753a271d55a6c8443))
* **dashboard:** keep skipped days under and count the days on screen ([#815](https://github.com/VoMinhKhoii/Kallo/issues/815)) ([86221be](https://github.com/VoMinhKhoii/Kallo/commit/86221bedb2b501fe898699696578e2552a0f13ac))
* **data:** correct food-row states and cards behind wrong meal numbers ([#638](https://github.com/VoMinhKhoii/Kallo/issues/638)) ([2d4adee](https://github.com/VoMinhKhoii/Kallo/commit/2d4adee8f7fd8d7c0b9c819054c61a77993d6d25))
* **data:** correct machine-translated Vietnamese food names ([#696](https://github.com/VoMinhKhoii/Kallo/issues/696)) ([10bd244](https://github.com/VoMinhKhoii/Kallo/commit/10bd2443523dc1eb8bbc1c00df0e6ea60247ddb5))
* **db:** send one query at a time on each connection ([#795](https://github.com/VoMinhKhoii/Kallo/issues/795)) ([76af1ac](https://github.com/VoMinhKhoii/Kallo/commit/76af1acabc00d026e11dc87ba09fc324b01b926b))
* **deploy:** include food display names in the Docker build ([#725](https://github.com/VoMinhKhoii/Kallo/issues/725)) ([08142b9](https://github.com/VoMinhKhoii/Kallo/commit/08142b94fd5684a86fa1365671f82838373b2f0c))
* **deps:** patch CVE-2026-133245 and CVE-2026-156956 ([#763](https://github.com/VoMinhKhoii/Kallo/issues/763)) ([da43fe2](https://github.com/VoMinhKhoii/Kallo/commit/da43fe23dbb718706e35e32fb682714d56ef6cde))
* **deps:** patch CVE-2026-144292, GHSA-qm7q-q8h9-jg8q ([#675](https://github.com/VoMinhKhoii/Kallo/issues/675)) ([bb3981c](https://github.com/VoMinhKhoii/Kallo/commit/bb3981c3784f53c69277e5e5140e98674c373c13))
* **deps:** patch CVE-2026-144684 ([#771](https://github.com/VoMinhKhoii/Kallo/issues/771)) ([a7bb161](https://github.com/VoMinhKhoii/Kallo/commit/a7bb161130baa733ff3808a613948ca555413d75))
* **deps:** patch GHSA-37g9-w4hg-h9qr GHSA-ghv9-86vm-4v8m GHSA-6jpm-p5cq-9q44 CVE-2026-140097 ([#664](https://github.com/VoMinhKhoii/Kallo/issues/664)) ([4b86d88](https://github.com/VoMinhKhoii/Kallo/commit/4b86d88639e090ef626a0342fd8f5f51dcdc99b0))
* **deps:** patch GHSA-rfgr-cjwv-66j6 ([#742](https://github.com/VoMinhKhoii/Kallo/issues/742)) ([e577b85](https://github.com/VoMinhKhoii/Kallo/commit/e577b85c28487099f061fb36299fba1f1ed5e7a4))
* **deps:** patch GHSA-w3gc-668g-rf8f ([#679](https://github.com/VoMinhKhoii/Kallo/issues/679)) ([c140262](https://github.com/VoMinhKhoii/Kallo/commit/c140262d86395bec63a9bc376b5e8df4024aea68))
* **deps:** security patches 2026-11-23 ([#618](https://github.com/VoMinhKhoii/Kallo/issues/618)) ([eefa22b](https://github.com/VoMinhKhoii/Kallo/commit/eefa22bcfa651bfb6d0981ec118f8e54e39edb34))
* **deps:** security patches 2026-12-03 ([#674](https://github.com/VoMinhKhoii/Kallo/issues/674)) ([f73ed2d](https://github.com/VoMinhKhoii/Kallo/commit/f73ed2dc67a57b75a11637111f0f1e7a3c1f8984))
* **deps:** upgrade Next.js from 16.4.6 to 16.5.3 ([#769](https://github.com/VoMinhKhoii/Kallo/issues/769)) ([07402e2](https://github.com/VoMinhKhoii/Kallo/commit/07402e25495b81e9b9f52cef8277cb1645b58477))
* **deps:** upgrade Next.js to 16.4.6 for the two critical RCEs ([#665](https://github.com/VoMinhKhoii/Kallo/issues/665)) ([e5d671c](https://github.com/VoMinhKhoii/Kallo/commit/e5d671c63d72528bb209f27d5823718545e7e6fd))
* **design:** align icon sizes and saved meal interactions ([#735](https://github.com/VoMinhKhoii/Kallo/issues/735)) ([271a975](https://github.com/VoMinhKhoii/Kallo/commit/271a975f3063985b891bb7801cbd6ce5b378d6b9))
* **email:** localize activation emails and open the right screen from launch links ([#773](https://github.com/VoMinhKhoii/Kallo/issues/773)) ([5b4db0a](https://github.com/VoMinhKhoii/Kallo/commit/5b4db0a7a8f7ed28d6bbe13fd4965e5d29a43e49))
* **i18n:** keep every toast to one short line on iOS and web ([#568](https://github.com/VoMinhKhoii/Kallo/issues/568)) ([49ff2de](https://github.com/VoMinhKhoii/Kallo/commit/49ff2de13fcac409dcf1a39bd77ba13b5cb112ee))
* **ios:** give the launch screen a dark-mode variant ([#631](https://github.com/VoMinhKhoii/Kallo/issues/631)) ([0cdb66d](https://github.com/VoMinhKhoii/Kallo/commit/0cdb66ddd70de3652663f80a8b2a7b61d80425aa))
* **ios:** release push registrations across failed check-ins and token rotation ([#716](https://github.com/VoMinhKhoii/Kallo/issues/716)) ([0a07499](https://github.com/VoMinhKhoii/Kallo/commit/0a07499bc73340096fdd953ea73d51ee9f4103fb))
* **landing:** offer the first 7 days of Premium, not 30 ([#694](https://github.com/VoMinhKhoii/Kallo/issues/694)) ([9fb4eb1](https://github.com/VoMinhKhoii/Kallo/commit/9fb4eb1a8682654aca0c328c438bd709281a66ac))
* **landing:** show the painted background whole, at a quarter of the size ([#574](https://github.com/VoMinhKhoii/Kallo/issues/574)) ([ff58094](https://github.com/VoMinhKhoii/Kallo/commit/ff580945b8f7d1975116b1f362e52f9aac428339))
* **launch:** count a meal for the day it was logged for ([#691](https://github.com/VoMinhKhoii/Kallo/issues/691)) ([20c634b](https://github.com/VoMinhKhoii/Kallo/commit/20c634b7f3b3d8c563dcf24ec60d7013560b4d2b))
* **logging:** clear relog picks from the composer when a meal is sent ([#571](https://github.com/VoMinhKhoii/Kallo/issues/571)) ([f80b5d4](https://github.com/VoMinhKhoii/Kallo/commit/f80b5d4d13c35074bea06144c04d1c4c6e162e66))
* **logging:** hide the under-logged notes while the keyboard is up ([#660](https://github.com/VoMinhKhoii/Kallo/issues/660)) ([49431e1](https://github.com/VoMinhKhoii/Kallo/commit/49431e11655116de9a1ad0018df0ab9c0b2bb7ed))
* **logging:** keep every dish's vessels open on the tape in meal edit ([#573](https://github.com/VoMinhKhoii/Kallo/issues/573)) ([d45c281](https://github.com/VoMinhKhoii/Kallo/commit/d45c281d5e55982d72d15821f1b6c2193eda6145))
* **logging:** keep food searches current and meal totals consistent ([#721](https://github.com/VoMinhKhoii/Kallo/issues/721)) ([c789df4](https://github.com/VoMinhKhoii/Kallo/commit/c789df449f4f5cf174ba23bd3f14d311a269f658))
* **logging:** move the Log page to the new day after midnight ([#692](https://github.com/VoMinhKhoii/Kallo/issues/692)) ([a8bb3c3](https://github.com/VoMinhKhoii/Kallo/commit/a8bb3c391ce9c9427d70e7c5a3584edf08646fa1))
* **logging:** put a meal logged for a past day after that day's meals ([#655](https://github.com/VoMinhKhoii/Kallo/issues/655)) ([26f72f6](https://github.com/VoMinhKhoii/Kallo/commit/26f72f640d03cadfcfeae3afcefb971ffa52b743))
* **logging:** refuse meals for a day that has not started ([#690](https://github.com/VoMinhKhoii/Kallo/issues/690)) ([578a945](https://github.com/VoMinhKhoii/Kallo/commit/578a94587ada18031f53e7cc035693bbddb5846d))
* **logging:** restore canceled meals and retry saves without repeating analysis ([#706](https://github.com/VoMinhKhoii/Kallo/issues/706)) ([da1baac](https://github.com/VoMinhKhoii/Kallo/commit/da1baac0b732a675b0e655bbd594d443d5fdb711))
* **logging:** stop Enter picking a food from the previous search ([#704](https://github.com/VoMinhKhoii/Kallo/issues/704)) ([7200e1c](https://github.com/VoMinhKhoii/Kallo/commit/7200e1c7b06cf9269243b6dbd0716fd65385de00))
* **logging:** trim a sent meal so blank lines don't stretch its bubble and card ([#673](https://github.com/VoMinhKhoii/Kallo/issues/673)) ([122c532](https://github.com/VoMinhKhoii/Kallo/commit/122c532266d9f02f3521217dabfdadd499074db5))
* **meals:** recover a lost confirmation without consuming another meal ([#713](https://github.com/VoMinhKhoii/Kallo/issues/713)) ([dc6eda0](https://github.com/VoMinhKhoii/Kallo/commit/dc6eda0b0dda6f25769b7fa1ff4eee97bf939389))
* **mobile:** drop the meal analysis when the account changes ([#699](https://github.com/VoMinhKhoii/Kallo/issues/699)) ([d4ed0b5](https://github.com/VoMinhKhoii/Kallo/commit/d4ed0b52a65b3ad22a2395077c12d8b41e367eea))
* **mobile:** drop the tan focus ring on text fields ([#697](https://github.com/VoMinhKhoii/Kallo/issues/697)) ([c474c93](https://github.com/VoMinhKhoii/Kallo/commit/c474c93ac63ec92d9e0f1a855b6e3280aa8fe5a2))
* **mobile:** isolate the nutrition overview across account changes ([#714](https://github.com/VoMinhKhoii/Kallo/issues/714)) ([ab7d966](https://github.com/VoMinhKhoii/Kallo/commit/ab7d966208e205750a71b6972782804e533fd9b1))
* **mobile:** keep meal drafts and retries on their original day ([#710](https://github.com/VoMinhKhoii/Kallo/issues/710)) ([950ebe2](https://github.com/VoMinhKhoii/Kallo/commit/950ebe2f7ce8057f6f19768a58a3e34db6dc6064))
* **mobile:** keep recent foods to the account that logged them ([#701](https://github.com/VoMinhKhoii/Kallo/issues/701)) ([8e0b4cc](https://github.com/VoMinhKhoii/Kallo/commit/8e0b4cc5c81cf7f9444db77ce9928cc9254a8a7f))
* **mobile:** match the calorie gauge and home widgets to the goal ([#739](https://github.com/VoMinhKhoii/Kallo/issues/739)) ([3d0dedf](https://github.com/VoMinhKhoii/Kallo/commit/3d0dedf7793327a351de042115126ad8bed58831))
* **mobile:** never send a request with another account's token ([#705](https://github.com/VoMinhKhoii/Kallo/issues/705)) ([88c7fef](https://github.com/VoMinhKhoii/Kallo/commit/88c7fefd5c080f6fcc9510403d6be55b6f03d91d))
* **mobile:** offer Scan product on Android ([#647](https://github.com/VoMinhKhoii/Kallo/issues/647)) ([afe1806](https://github.com/VoMinhKhoii/Kallo/commit/afe1806057412485fa1525b732571aae1e34a5d8))
* **mobile:** open in your saved theme instead of a cream flash ([#599](https://github.com/VoMinhKhoii/Kallo/issues/599)) ([6b871ec](https://github.com/VoMinhKhoii/Kallo/commit/6b871ec0112e98afb83ec18ef1693b3bb007d5a6))
* **mobile:** open the share sheet when exporting account data ([#817](https://github.com/VoMinhKhoii/Kallo/issues/817)) ([30056f9](https://github.com/VoMinhKhoii/Kallo/commit/30056f96ec21ca80e29bfeec2a3b74467cc0002e))
* **mobile:** send the launch warm-up ping ([#702](https://github.com/VoMinhKhoii/Kallo/issues/702)) ([e094523](https://github.com/VoMinhKhoii/Kallo/commit/e0945234aa9c6fce6fb478a4f56921daebae5c83))
* **mobile:** stop AccountLanguageSync from cancelling profileProvider on boot ([#651](https://github.com/VoMinhKhoii/Kallo/issues/651)) ([acc8448](https://github.com/VoMinhKhoii/Kallo/commit/acc844814c7c322d105b025a04baabf6a3f15fd1))
* **moderation:** keep whole characters in report emails ([#724](https://github.com/VoMinhKhoii/Kallo/issues/724)) ([9227cca](https://github.com/VoMinhKhoii/Kallo/commit/9227ccad347c69126842764e8a1d7fe53b7a4504))
* **navigation:** keep desktop sidebar icons steady during collapse ([#744](https://github.com/VoMinhKhoii/Kallo/issues/744)) ([a0173ef](https://github.com/VoMinhKhoii/Kallo/commit/a0173efbcc8f38c21864b2915c6f538461b72027))
* **nutrition:** count cheat meals in averages and counted days ([#814](https://github.com/VoMinhKhoii/Kallo/issues/814)) ([f1d9b38](https://github.com/VoMinhKhoii/Kallo/commit/f1d9b38214bcf67458bed77f46176c5ab46c1672))
* **nutrition:** count hand-marked days in the previous period ([#808](https://github.com/VoMinhKhoii/Kallo/issues/808)) ([2d87ff9](https://github.com/VoMinhKhoii/Kallo/commit/2d87ff97536cfc5fe8b5af2e6d4d07a64d69fcbe))
* **nutrition:** keep month names apart and fill the empty page end ([#787](https://github.com/VoMinhKhoii/Kallo/issues/787)) ([3473c63](https://github.com/VoMinhKhoii/Kallo/commit/3473c6370d72cb5d50e59b541c7c3ba97ec15c58))
* **nutrition:** keep the kcal axis step growing past 2500 ([#646](https://github.com/VoMinhKhoii/Kallo/issues/646)) ([f4d2b8f](https://github.com/VoMinhKhoii/Kallo/commit/f4d2b8fdf0b2f0052e1e44dbff3bc7126b3c6b60))
* **onboarding:** show the deficit the daily target really gives ([#810](https://github.com/VoMinhKhoii/Kallo/issues/810)) ([81b8348](https://github.com/VoMinhKhoii/Kallo/commit/81b83483fdca051f6d28c325b00cfba3c23de40e))
* **portion:** resize vessel tiers and read half a bowl on one part ([#619](https://github.com/VoMinhKhoii/Kallo/issues/619)) ([ae0591a](https://github.com/VoMinhKhoii/Kallo/commit/ae0591a3f2402baa70a57d974254389e233f0c9d))
* **privacy:** name Anthropic in the AI consent and ask again ([#685](https://github.com/VoMinhKhoii/Kallo/issues/685)) ([74dbfba](https://github.com/VoMinhKhoii/Kallo/commit/74dbfba34f0693936f93b3ed6196527943d0bce2))
* **proxy:** reject scanner paths and identify reminder cron traffic ([#726](https://github.com/VoMinhKhoii/Kallo/issues/726)) ([9d8c6a3](https://github.com/VoMinhKhoii/Kallo/commit/9d8c6a3cc828de623900bbb1e8b0a62252e2b5d1))
* **proxy:** serve crawlers cached copies of public pages ([#643](https://github.com/VoMinhKhoii/Kallo/issues/643)) ([ab225f2](https://github.com/VoMinhKhoii/Kallo/commit/ab225f24f549974122825b136d37df11e36f7866))
* recover interrupted Kallo flows across web and mobile ([#752](https://github.com/VoMinhKhoii/Kallo/issues/752)) ([418b5f6](https://github.com/VoMinhKhoii/Kallo/commit/418b5f631c335772998d5beb0a77d1c14b466051))
* **reminders:** continue after a failed push batch ([#715](https://github.com/VoMinhKhoii/Kallo/issues/715)) ([7f5d266](https://github.com/VoMinhKhoii/Kallo/commit/7f5d266e27f2b92c912baf434861f5d2a1f03629))
* **reminders:** drop four lines and reword five Vietnamese ones ([#781](https://github.com/VoMinhKhoii/Kallo/issues/781)) ([ac77b6d](https://github.com/VoMinhKhoii/Kallo/commit/ac77b6d58fed28f45500ce17e9de7655580d57e0))
* reward launch missions independently during the first 14 days ([#718](https://github.com/VoMinhKhoii/Kallo/issues/718)) ([edee884](https://github.com/VoMinhKhoii/Kallo/commit/edee884fd062cf5e20e746b6854c64136575a958))
* **seo:** count Indomie seasoning once on the mì gói page ([#820](https://github.com/VoMinhKhoii/Kallo/issues/820)) ([d093db6](https://github.com/VoMinhKhoii/Kallo/commit/d093db62f33078c21db0174222e403720a902ff0))
* **seo:** count the whole can of condensed chicken noodle soup ([#821](https://github.com/VoMinhKhoii/Kallo/issues/821)) ([f7f9541](https://github.com/VoMinhKhoii/Kallo/commit/f7f954144aba47af2e82d1d1a291eb7486c6279e))
* **seo:** name the hủ tiếu and mì Quảng styles people search for ([#597](https://github.com/VoMinhKhoii/Kallo/issues/597)) ([954da78](https://github.com/VoMinhKhoii/Kallo/commit/954da785e50426ae8ba6cfeeb90a3bf4558cc90c))
* **seo:** say the same product facts on every page ([#600](https://github.com/VoMinhKhoii/Kallo/issues/600)) ([7bf934a](https://github.com/VoMinhKhoii/Kallo/commit/7bf934a1c8cc2a32df717929cd9a2c56c465bcfa))
* **seo:** serve public pages as plain HTML, with structured data and a meal table ([#561](https://github.com/VoMinhKhoii/Kallo/issues/561)) ([2144897](https://github.com/VoMinhKhoii/Kallo/commit/214489785de11d359f2cc93ff7c149608edf4788))
* **ui:** text is ink or muted ink only, on web and iOS ([#617](https://github.com/VoMinhKhoii/Kallo/issues/617)) ([66f97ce](https://github.com/VoMinhKhoii/Kallo/commit/66f97cee6be9274c235c5c94f5300510b5f6f600))
* **web:** align shared meal invites with iOS and restore button cursors ([#736](https://github.com/VoMinhKhoii/Kallo/issues/736)) ([8362336](https://github.com/VoMinhKhoii/Kallo/commit/83623362cb708c263bbafaddaf5dcccd95660a25))
* **web:** answer 404, not 500, for a first segment that is not a locale ([#579](https://github.com/VoMinhKhoii/Kallo/issues/579)) ([e437ac7](https://github.com/VoMinhKhoii/Kallo/commit/e437ac7d3ea9b526fb9b7466f5d746184c5ea0ea))
* **web:** give every build its own static asset URLs ([#613](https://github.com/VoMinhKhoii/Kallo/issues/613)) ([bf1d41c](https://github.com/VoMinhKhoii/Kallo/commit/bf1d41c38d23b235832fa84a14c61f01d9c6a716))
* **web:** keep IME keystrokes out of meal and profile actions ([#717](https://github.com/VoMinhKhoii/Kallo/issues/717)) ([71677ab](https://github.com/VoMinhKhoii/Kallo/commit/71677ab79df44fa54cfb096f108c05e7e82ea01c))
* **web:** protect newer drafts when an earlier save completes ([#712](https://github.com/VoMinhKhoii/Kallo/issues/712)) ([9c3f347](https://github.com/VoMinhKhoii/Kallo/commit/9c3f3473778f979f71d2758aaca8fab148552b6c))
* **web:** stop Circle jumping and Logging re-rendering on load ([#770](https://github.com/VoMinhKhoii/Kallo/issues/770)) ([beb9826](https://github.com/VoMinhKhoii/Kallo/commit/beb98268386d7455b6cc452768bc5a0eac7fb840))


### Performance

* **ai:** drop Call 1's two free-text notes so its schema compiles in 25 s ([#592](https://github.com/VoMinhKhoii/Kallo/issues/592)) ([03c347a](https://github.com/VoMinhKhoii/Kallo/commit/03c347a986348a1819733b6fc74705555ff017e1))
* **ai:** keep the shared Claude prompt prefix cached for an hour ([#570](https://github.com/VoMinhKhoii/Kallo/issues/570)) ([b508fa4](https://github.com/VoMinhKhoii/Kallo/commit/b508fa431ecfcaeebb82a3948031c4c4090e96e2))
* **api:** stop fetching signing keys on every request burst ([#603](https://github.com/VoMinhKhoii/Kallo/issues/603)) ([b1892d1](https://github.com/VoMinhKhoii/Kallo/commit/b1892d1f9435ef45f0f7d5731c728f5577795abd))
* **auth:** pre-refresh stale browser sessions and share proxy refreshes ([#626](https://github.com/VoMinhKhoii/Kallo/issues/626)) ([a85fbc6](https://github.com/VoMinhKhoii/Kallo/commit/a85fbc6923c56a07a91167c3871633742d85df61))
* **auth:** send one session refresh per expired session, not one per request ([#608](https://github.com/VoMinhKhoii/Kallo/issues/608)) ([6d63ee2](https://github.com/VoMinhKhoii/Kallo/commit/6d63ee252f5641371a1398733823df046ad7155b))
* **auth:** share one in-flight session check per session ([#607](https://github.com/VoMinhKhoii/Kallo/issues/607)) ([c30d8ef](https://github.com/VoMinhKhoii/Kallo/commit/c30d8eff1036f52fae30d3dda7bd8925d4108ddc))
* **circle:** speed up feed navigation and simplify font loading ([6275375](https://github.com/VoMinhKhoii/Kallo/commit/62753754a608585ee6aef51eeecf9df40e90a449))
* **db:** move card embeddings to GCS, retire Postgres search and trace writes, drop unused indexes ([#687](https://github.com/VoMinhKhoii/Kallo/issues/687)) ([4e2b6c2](https://github.com/VoMinhKhoii/Kallo/commit/4e2b6c2db633671b15d470e2015f8caa1912a78f))
* **db:** trace each postgres.js query in Sentry ([#605](https://github.com/VoMinhKhoii/Kallo/issues/605)) ([5848453](https://github.com/VoMinhKhoii/Kallo/commit/5848453a176d5af95824d76bf775cdb2a038fd04))
* **deploy:** resize the landing paintings before a candidate takes traffic ([#614](https://github.com/VoMinhKhoii/Kallo/issues/614)) ([4de99f3](https://github.com/VoMinhKhoii/Kallo/commit/4de99f3335d1926dc6983938adabd574d64ea004))
* **deploy:** run prod with a 64 MB V8 young generation ([#610](https://github.com/VoMinhKhoii/Kallo/issues/610)) ([fb59e20](https://github.com/VoMinhKhoii/Kallo/commit/fb59e205635f6979fbc2bd3252b03b144c403425))
* **deploy:** run the server without V8's idle memory reducer ([#611](https://github.com/VoMinhKhoii/Kallo/issues/611)) ([67c8b5f](https://github.com/VoMinhKhoii/Kallo/commit/67c8b5f5eb8cb82ba909e8a3c4f5d4e1e7dfffc4))
* give kallo-prod two vCPUs between and during requests ([#728](https://github.com/VoMinhKhoii/Kallo/issues/728)) ([10830d4](https://github.com/VoMinhKhoii/Kallo/commit/10830d4e1347eec1e4285e8b9ac2127f85049184))
* **social:** read only the circle's shares for the friends feed ([#784](https://github.com/VoMinhKhoii/Kallo/issues/784)) ([b380398](https://github.com/VoMinhKhoii/Kallo/commit/b380398ef62d57024fb4b07104b05399bf41eeec))
* **storage:** load the S3 SDK on the first storage call ([#700](https://github.com/VoMinhKhoii/Kallo/issues/700)) ([6a805b1](https://github.com/VoMinhKhoii/Kallo/commit/6a805b193239dc83fbbbbf7cfc6f741dac716753))
* warm a new instance's DB pool and routes before it takes traffic ([#606](https://github.com/VoMinhKhoii/Kallo/issues/606)) ([0864686](https://github.com/VoMinhKhoii/Kallo/commit/086468626832cb64705bd0adf63b786aa84d225f))
* **web:** load PostHog on first use, zod/mini and per-area illustrations ([#552](https://github.com/VoMinhKhoii/Kallo/issues/552)) ([bf592ed](https://github.com/VoMinhKhoii/Kallo/commit/bf592ed44c169d9b377a5adaac4f55c3c3e4d365))
* **web:** run the public pages' animations in CSS so content paints without JS ([#555](https://github.com/VoMinhKhoii/Kallo/issues/555)) ([725ae62](https://github.com/VoMinhKhoii/Kallo/commit/725ae62b2b6990fcac781fe0e484c03fd6a652ca))
* **web:** serve the calorie, tool and comparison pages fully static ([#612](https://github.com/VoMinhKhoii/Kallo/issues/612)) ([abccec0](https://github.com/VoMinhKhoii/Kallo/commit/abccec0cc03275ad78718ff9aff75d6eee98ee7c))
* **web:** stop inlining CSS and give crawlers a small hero image ([#598](https://github.com/VoMinhKhoii/Kallo/issues/598)) ([0c1ca04](https://github.com/VoMinhKhoii/Kallo/commit/0c1ca04982955c8825a43ef6645e4d2a2f481f66))


### Refactor

* **ai:** one precise-analysis entry for the app and the capture scripts ([#635](https://github.com/VoMinhKhoii/Kallo/issues/635)) ([15f1030](https://github.com/VoMinhKhoii/Kallo/commit/15f1030bc8bdb24bec401afd4201863717c5de0a))
* **ai:** retire the v1 meal pipeline and keep provider fallback ([#711](https://github.com/VoMinhKhoii/Kallo/issues/711)) ([6ab790b](https://github.com/VoMinhKhoii/Kallo/commit/6ab790b0226eb0ff9a0dfa4991131269145e6ff8))
* **auth:** type the auth error codes and read locales from config ([#653](https://github.com/VoMinhKhoii/Kallo/issues/653)) ([24e1ece](https://github.com/VoMinhKhoii/Kallo/commit/24e1ece3df10946bf542d83fae204e38ac5ea1ab))
* **mobile:** remove unread paywall and query state ([#708](https://github.com/VoMinhKhoii/Kallo/issues/708)) ([b589330](https://github.com/VoMinhKhoii/Kallo/commit/b5893309226adadddea1d797e469260fa9a765c1))
* **web:** delete unread scan and onboarding state ([#703](https://github.com/VoMinhKhoii/Kallo/issues/703)) ([a2d8061](https://github.com/VoMinhKhoii/Kallo/commit/a2d80615e1731931a2b1f821f828c14e3285b612))


### Documentation

* account for reminder traffic in Cloud Run idle costs ([#730](https://github.com/VoMinhKhoii/Kallo/issues/730)) ([c23fd71](https://github.com/VoMinhKhoii/Kallo/commit/c23fd71bb63f3b7f1a3928764b6465fc1a32a3b8))
* add security lessons and point code review at them ([#545](https://github.com/VoMinhKhoii/Kallo/issues/545)) ([d91eabf](https://github.com/VoMinhKhoii/Kallo/commit/d91eabf0eae8c6eb8c8d6f035d818e432bb3aa65))
* date the English meal guide to the revised soup example ([#822](https://github.com/VoMinhKhoii/Kallo/issues/822)) ([4b93c21](https://github.com/VoMinhKhoii/Kallo/commit/4b93c21e96a453fdadefc09ae3c812c1c6663f3b))
* **legal:** name Apple and Google as push notification providers ([#768](https://github.com/VoMinhKhoii/Kallo/issues/768)) ([c53315c](https://github.com/VoMinhKhoii/Kallo/commit/c53315c3d9c42ad0d08d87905587a6f697f3fd98))
* **review:** give low-tier PRs a shorter loop and write down who may merge ([#749](https://github.com/VoMinhKhoii/Kallo/issues/749)) ([cbccf4e](https://github.com/VoMinhKhoii/Kallo/commit/cbccf4e1d682d67543a93b976f475545c708092b))

## [1.22.0](https://github.com/VoMinhKhoii/Kallo/compare/v1.21.0...v1.22.0) (2026-11-02)


### Features

* **seo:** 25 Vietnamese food calorie pages and a /vi/calories hub ([#534](https://github.com/VoMinhKhoii/Kallo/issues/534)) ([f51babf](https://github.com/VoMinhKhoii/Kallo/commit/f51babf765641b1a251936e274c564d56fdaf6e8))
* **seo:** 50 food calorie pages and a /calories hub ([#514](https://github.com/VoMinhKhoii/Kallo/issues/514)) ([b48df5c](https://github.com/VoMinhKhoii/Kallo/commit/b48df5cf56970018d0554c7702b3470bd731e23e))
* **seo:** add a chicken burrito calories page and one header style ([#513](https://github.com/VoMinhKhoii/Kallo/issues/513)) ([0d5fe3d](https://github.com/VoMinhKhoii/Kallo/commit/0d5fe3da542ad81aa2cc4140ca7df84fd381ebc2))
* **seo:** an original-data page on how much the same meal varies (EN + VI) ([#537](https://github.com/VoMinhKhoii/Kallo/issues/537)) ([2096c72](https://github.com/VoMinhKhoii/Kallo/commit/2096c72e1082d72d389c478c980c10496680c83d))
* **seo:** free TDEE, deficit, macro, protein and BMI calculators (EN + VI) ([#522](https://github.com/VoMinhKhoii/Kallo/issues/522)) ([cd990a7](https://github.com/VoMinhKhoii/Kallo/commit/cd990a7e0d4831a47a001b2a2801252e0c69a7ff))
* **settings:** open settings as a dialog over the app ([#512](https://github.com/VoMinhKhoii/Kallo/issues/512)) ([026ffb3](https://github.com/VoMinhKhoii/Kallo/commit/026ffb3cd3e2409a99908bd449939534cd8e195a))


### Bug Fixes

* **account:** bound and rate limit complete data exports ([#530](https://github.com/VoMinhKhoii/Kallo/issues/530)) ([c3c915c](https://github.com/VoMinhKhoii/Kallo/commit/c3c915c5c5c2251df58e75351f956c3d0762907c))
* **auth:** charge caller budgets before shared limits ([#528](https://github.com/VoMinhKhoii/Kallo/issues/528)) ([a4f6764](https://github.com/VoMinhKhoii/Kallo/commit/a4f67640d78b430b098ea3e102349aa960abc492))
* **logging:** prefill-only meal links and per-account composer drafts ([#540](https://github.com/VoMinhKhoii/Kallo/issues/540)) ([bd1284e](https://github.com/VoMinhKhoii/Kallo/commit/bd1284ebc632745e6728a3f417e3e0ee7f88acfa))
* **mobile:** draw the composer's focus ring over its content ([#509](https://github.com/VoMinhKhoii/Kallo/issues/509)) ([d340db4](https://github.com/VoMinhKhoii/Kallo/commit/d340db424834690d94d2b5686bf54a28826c5e1d))
* **mobile:** stop sign-out crashing in the router's redirect refresh ([#510](https://github.com/VoMinhKhoii/Kallo/issues/510)) ([c62180d](https://github.com/VoMinhKhoii/Kallo/commit/c62180d85b541041aef2ef43f30a7334a31dd2aa))
* **notifications:** charge the actor's push budget before the shared one ([#539](https://github.com/VoMinhKhoii/Kallo/issues/539)) ([a648ec2](https://github.com/VoMinhKhoii/Kallo/commit/a648ec2078b2f861896ae932ac1e248eec222314))
* **profile:** pass a sign-in picture on only from an allowed image host ([#542](https://github.com/VoMinhKhoii/Kallo/issues/542)) ([27f5e1a](https://github.com/VoMinhKhoii/Kallo/commit/27f5e1a560b6a388aed35550f72b201c63a5c323))
* **rate-limit:** stop leaked slots from locking people out of relog ([#502](https://github.com/VoMinhKhoii/Kallo/issues/502)) ([dc4d1a2](https://github.com/VoMinhKhoii/Kallo/commit/dc4d1a2d28d2f1a08b2902c84cc5d4f425e69cb5))
* scope persisted meal nutrients to viewer access ([#529](https://github.com/VoMinhKhoii/Kallo/issues/529)) ([8bfd6e2](https://github.com/VoMinhKhoii/Kallo/commit/8bfd6e2f15bed8abc27355792be45c16ecc83b88))
* scrub database errors and validate profile countries ([#533](https://github.com/VoMinhKhoii/Kallo/issues/533)) ([33b78c9](https://github.com/VoMinhKhoii/Kallo/commit/33b78c9beb75db94b114f56213e8c9ef32cb8990))
* **sentry:** ignore the iOS in-app browser's missing webkit bridge error ([#505](https://github.com/VoMinhKhoii/Kallo/issues/505)) ([67db194](https://github.com/VoMinhKhoii/Kallo/commit/67db19497ec3be80192565a0d335d3f87992fb7f))
* **social:** check friend-since in direct chats, answer blocked invites like invalid ones, bind relationship helpers to the caller ([#532](https://github.com/VoMinhKhoii/Kallo/issues/532)) ([fd94d36](https://github.com/VoMinhKhoii/Kallo/commit/fd94d36f84692c719611cd274e80615e67b45f2e))
* **social:** invite links connect only with the owner's consent ([#543](https://github.com/VoMinhKhoii/Kallo/issues/543)) ([7836374](https://github.com/VoMinhKhoii/Kallo/commit/7836374b85f98b4a3daea7e58559bd545d0968f3))
* **waitlist:** answer every signup the same way and budget mail per mailbox ([#541](https://github.com/VoMinhKhoii/Kallo/issues/541)) ([571dfa6](https://github.com/VoMinhKhoii/Kallo/commit/571dfa6c2a4b50e524245e20620bbff5ab999524))

## [1.21.0](https://github.com/VoMinhKhoii/Kallo/compare/v1.20.0...v1.21.0) (2026-10-28)


### Features

* add a $10/day app-wide AI spend brake ([#491](https://github.com/VoMinhKhoii/Kallo/issues/491)) ([c8a1d1a](https://github.com/VoMinhKhoii/Kallo/commit/c8a1d1af3d945f51341dd40cf0217459a5766208))
* **ai:** build and publish the card search artifact on each prod deploy ([#455](https://github.com/VoMinhKhoii/Kallo/issues/455)) ([53693fc](https://github.com/VoMinhKhoii/Kallo/commit/53693fc02add1b49a8546bb7546eac90ec20e57b))
* **ai:** copy meal traces to Cloudflare D1 for the admin dashboard ([#488](https://github.com/VoMinhKhoii/Kallo/issues/488)) ([1d76cfb](https://github.com/VoMinhKhoii/Kallo/commit/1d76cfb0f94f0bc382e59dea901141ba357c7e89))
* **ai:** record cost, latency and fallback on every model call ([#460](https://github.com/VoMinhKhoii/Kallo/issues/460)) ([1c2db0c](https://github.com/VoMinhKhoii/Kallo/commit/1c2db0caaae70c04cd38ad773015d713ac9ac1c0))
* **ai:** search food cards in the container from the deploy's artifact ([#456](https://github.com/VoMinhKhoii/Kallo/issues/456)) ([5ccae9e](https://github.com/VoMinhKhoii/Kallo/commit/5ccae9e6b6827e67bbff9739674694f7050d9b55))
* **auth:** sign in by email code and check Turnstile in the auth proxy ([#489](https://github.com/VoMinhKhoii/Kallo/issues/489)) ([b0afd16](https://github.com/VoMinhKhoii/Kallo/commit/b0afd16ee70f95d905839aec815bd8f3396da123))
* bring the kallo-proxy Worker into the repo with per-IP flood limits ([#493](https://github.com/VoMinhKhoii/Kallo/issues/493)) ([22045dd](https://github.com/VoMinhKhoii/Kallo/commit/22045ddfd65c2643a6b08b727e4491485e0d7e42))
* **ci:** refresh prod's card search index nightly when the card data changes ([#459](https://github.com/VoMinhKhoii/Kallo/issues/459)) ([4e57544](https://github.com/VoMinhKhoii/Kallo/commit/4e57544efde18ceb8c2b602d40645e1bb6bbf65d))
* **dashboard:** fit more recent days to the heatmap's width, not bigger squares ([#507](https://github.com/VoMinhKhoii/Kallo/issues/507)) ([348a6b6](https://github.com/VoMinhKhoii/Kallo/commit/348a6b69fdff7c758b3c1a7e3fd5c22f368b04c5))
* **dashboard:** review and confirm awaiting heatmap days in place; iOS 26-style confirm dialog ([#498](https://github.com/VoMinhKhoii/Kallo/issues/498)) ([7276027](https://github.com/VoMinhKhoii/Kallo/commit/7276027f2a7efd4bb7309b5addbf9a13a9743396))
* **email:** send through Cloudflare Email Sending instead of Resend ([#487](https://github.com/VoMinhKhoii/Kallo/issues/487)) ([2e7aeb5](https://github.com/VoMinhKhoii/Kallo/commit/2e7aeb5a1f80da81897f1b7b802b612a5d06483e))
* **logging:** discard unsaved meals on web and iOS ([#447](https://github.com/VoMinhKhoii/Kallo/issues/447)) ([507bbeb](https://github.com/VoMinhKhoii/Kallo/commit/507bbeba356c158e12ef19917391ea5ce52c7ae2))
* **mobile:** dark mode — Graphite and Aurora themes ([#479](https://github.com/VoMinhKhoii/Kallo/issues/479)) ([09d328d](https://github.com/VoMinhKhoii/Kallo/commit/09d328db1d050e1f121afd38029270ad5b6ba47d))
* **mobile:** draw and move segmented controls like iOS 26's own ([#449](https://github.com/VoMinhKhoii/Kallo/issues/449)) ([932577e](https://github.com/VoMinhKhoii/Kallo/commit/932577eef9658b46d413a3acd7374e79f37e3ba2))
* **mobile:** edit a meal's servings, amount and size from one sheet ([#482](https://github.com/VoMinhKhoii/Kallo/issues/482)) ([976f4f1](https://github.com/VoMinhKhoii/Kallo/commit/976f4f185cfbdf2e4569b49add665905f708ec77))
* **mobile:** show the theme icons in the Appearance sheet ([#484](https://github.com/VoMinhKhoii/Kallo/issues/484)) ([d33750c](https://github.com/VoMinhKhoii/Kallo/commit/d33750c3308ccc35b2a947c3959b7d0c5351ee77))
* **web:** dark mode — Graphite and Aurora themes ([#478](https://github.com/VoMinhKhoii/Kallo/issues/478)) ([8fa176c](https://github.com/VoMinhKhoii/Kallo/commit/8fa176c60b13068065b7bf07aeb8828c52f40800))
* **web:** edit a meal's servings, amount and size from one dialog ([#483](https://github.com/VoMinhKhoii/Kallo/issues/483)) ([c112609](https://github.com/VoMinhKhoii/Kallo/commit/c1126098a246da59c9ed749a1fd79807b9ed4dea))
* **web:** pick the theme from the account menu, with icons ([#481](https://github.com/VoMinhKhoii/Kallo/issues/481)) ([a5776ed](https://github.com/VoMinhKhoii/Kallo/commit/a5776edba0bd5a98c9310ad4c520e4704fcf8342))
* **web:** theme the landing page with a header theme switch ([#486](https://github.com/VoMinhKhoii/Kallo/issues/486)) ([7824ca6](https://github.com/VoMinhKhoii/Kallo/commit/7824ca6abdb3770b9f77a3225755d18725de903f))


### Bug Fixes

* **ai:** load the card search index before a container takes traffic ([#458](https://github.com/VoMinhKhoii/Kallo/issues/458)) ([42f1874](https://github.com/VoMinhKhoii/Kallo/commit/42f1874ab93e486f7cea27e0e9999e92f3bda979))
* **ai:** ship Call 2's refuse share as emitted and name the refuse kind first ([#465](https://github.com/VoMinhKhoii/Kallo/issues/465)) ([889f945](https://github.com/VoMinhKhoii/Kallo/commit/889f94581fc3add145e11d6d3ad5f1cd32e36bdc))
* **ai:** size a bowl of rice by the user's country ([#480](https://github.com/VoMinhKhoii/Kallo/issues/480)) ([58b030d](https://github.com/VoMinhKhoii/Kallo/commit/58b030d10a95722796be373c7b3aa687d0d3af2e))
* **ai:** size weighed and shared dishes to the weight the user typed ([#441](https://github.com/VoMinhKhoii/Kallo/issues/441)) ([38b45b4](https://github.com/VoMinhKhoii/Kallo/commit/38b45b450f779fb15a046473f1e6f82ded03c685))
* **ai:** stop cold-start matching timeouts and Haiku's dropped dishes ([#443](https://github.com/VoMinhKhoii/Kallo/issues/443)) ([d4cc66b](https://github.com/VoMinhKhoii/Kallo/commit/d4cc66bd740b7adbf6b746dd7536cde1c90d111b))
* **auth:** sign in on the onboarding gradient, with a global line and no demo ([#476](https://github.com/VoMinhKhoii/Kallo/issues/476)) ([c826ad3](https://github.com/VoMinhKhoii/Kallo/commit/c826ad323eb88e1b79cdbd7174caba3adf02738c))
* **auth:** wait for io() before building the server Supabase client ([#474](https://github.com/VoMinhKhoii/Kallo/issues/474)) ([0bd9f47](https://github.com/VoMinhKhoii/Kallo/commit/0bd9f47e25ea16caa1fdf556f6c09c0742e586ec))
* **deps:** patch security advisories and land the worthwhile dependency upgrades ([#450](https://github.com/VoMinhKhoii/Kallo/issues/450)) ([a00a123](https://github.com/VoMinhKhoii/Kallo/commit/a00a1239e17ee9e08ee080352ef0c914434f5dd2))
* **groups:** add the missing share/unshare toast copy on web ([#453](https://github.com/VoMinhKhoii/Kallo/issues/453)) ([6eec178](https://github.com/VoMinhKhoii/Kallo/commit/6eec1780555f28f5d547cbf7a7ccf0964eef6c64))
* **logging:** show the saved total on a day that holds an unsaved card ([#451](https://github.com/VoMinhKhoii/Kallo/issues/451)) ([4cb12db](https://github.com/VoMinhKhoii/Kallo/commit/4cb12dbfe9b78b93a32a6e307f0244ea25ea6300))
* **mobile:** clip the composer card so its top corners stay round ([#495](https://github.com/VoMinhKhoii/Kallo/issues/495)) ([d9479a1](https://github.com/VoMinhKhoii/Kallo/commit/d9479a1d6159546817bc7f4155abbd113d7ea19a))
* **mobile:** hold a launch notification tap until the first screen ([#448](https://github.com/VoMinhKhoii/Kallo/issues/448)) ([978c21d](https://github.com/VoMinhKhoii/Kallo/commit/978c21d91951aec0998bacb08a9d5e40f91c4ae2))
* **mobile:** sign out when the server revokes the session ([#475](https://github.com/VoMinhKhoii/Kallo/issues/475)) ([ca9c5f9](https://github.com/VoMinhKhoii/Kallo/commit/ca9c5f98bf7668ab08bc32c81a0d6267f3e7d9e3))
* **onboarding:** floor cut targets at 1,200 kcal (women) / 1,500 (men) ([#496](https://github.com/VoMinhKhoii/Kallo/issues/496)) ([a780022](https://github.com/VoMinhKhoii/Kallo/commit/a780022276bb113063e34a7e96173ecb31d8d531))
* **pipeline:** keep alcohol calories from matched drink rows ([#440](https://github.com/VoMinhKhoii/Kallo/issues/440)) ([830dc79](https://github.com/VoMinhKhoii/Kallo/commit/830dc793a7f6f33d466b6a82c78e3d4a3161d363))
* **rate-limit:** size each slot's lifetime to the request it guards ([#506](https://github.com/VoMinhKhoii/Kallo/issues/506)) ([ff9061a](https://github.com/VoMinhKhoii/Kallo/commit/ff9061ac89e8bdb6189dc3ec2df5446fbb7d21bc))
* **seo:** give search engines the site name, page subjects and links they lacked ([#452](https://github.com/VoMinhKhoii/Kallo/issues/452)) ([69ed627](https://github.com/VoMinhKhoii/Kallo/commit/69ed627cda523af2b4f9a1b816db604720ef73a9))
* **web:** make the selected tab visible in Graphite and Aurora ([#497](https://github.com/VoMinhKhoii/Kallo/issues/497)) ([ccf8627](https://github.com/VoMinhKhoii/Kallo/commit/ccf86274534a0213c6c39ed178d103651cf84c20))
* **web:** stop the dashboard and logging header boxing out the Aurora glow ([#485](https://github.com/VoMinhKhoii/Kallo/issues/485)) ([04c6d6b](https://github.com/VoMinhKhoii/Kallo/commit/04c6d6bcb682336171ae3eaf25f6a2347bb5d17a))
* **web:** stop the logging page shifting while it loads, and ratchet the latency wins ([#503](https://github.com/VoMinhKhoii/Kallo/issues/503)) ([cdd166d](https://github.com/VoMinhKhoii/Kallo/commit/cdd166de5eb42aacfb1b33219181bb0fd9098cd2))


### Performance

* **ai:** log meal traces to Cloud Logging, add request summaries and retention ([#461](https://github.com/VoMinhKhoii/Kallo/issues/461)) ([d9a31c4](https://github.com/VoMinhKhoii/Kallo/commit/d9a31c4ea0f3a1a88c1e794c00668dcc25558712))
* **ai:** make the boot catalog warm reach the meal route; drop the nutrition preload ([#454](https://github.com/VoMinhKhoii/Kallo/issues/454)) ([fdde485](https://github.com/VoMinhKhoii/Kallo/commit/fdde4850d1581b8ea6100e2f85b58f01587a51f7))
* **ai:** start loading the card catalog when a container boots ([#445](https://github.com/VoMinhKhoii/Kallo/issues/445)) ([d462ffe](https://github.com/VoMinhKhoii/Kallo/commit/d462ffe512d3260e406c507defd5671b13920574))
* **auth:** check sign-ins locally instead of asking the Auth server ([#499](https://github.com/VoMinhKhoii/Kallo/issues/499)) ([d1e5976](https://github.com/VoMinhKhoii/Kallo/commit/d1e597606903937887f8cc4cc89527df3386160b))
* **db:** keep ingredient decisions view to 30 days and add exact request time ([#463](https://github.com/VoMinhKhoii/Kallo/issues/463)) ([1c9bb38](https://github.com/VoMinhKhoii/Kallo/commit/1c9bb3889e85c7e7c45de5620e9308b467bd3504))
* **db:** keep telemetry 61 days instead of 181/90 ([#462](https://github.com/VoMinhKhoii/Kallo/issues/462)) ([40c2e7c](https://github.com/VoMinhKhoii/Kallo/commit/40c2e7cd66a00adf7c917f8b3f519bbd0fb35e73))
* **matching:** store each food-card string once and prune duplicate names ([#444](https://github.com/VoMinhKhoii/Kallo/issues/444)) ([76519f8](https://github.com/VoMinhKhoii/Kallo/commit/76519f85268b2ffebc91de7007acb67f32559847))
* **mobile:** open on the last saved dashboard and stop waiting on early refreshes ([#501](https://github.com/VoMinhKhoii/Kallo/issues/501)) ([133e787](https://github.com/VoMinhKhoii/Kallo/commit/133e787f0fe2d440ccc241083dbe54fb6209a2ba))
* **web:** load page data with parallel GETs and prefetch on nav intent ([#500](https://github.com/VoMinhKhoii/Kallo/issues/500)) ([749507f](https://github.com/VoMinhKhoii/Kallo/commit/749507fb1495a8d776031feeb081090f0a3f5240))


### Refactor

* merge the analysis guard into the one rate limiter ([#492](https://github.com/VoMinhKhoii/Kallo/issues/492)) ([a576b13](https://github.com/VoMinhKhoii/Kallo/commit/a576b13aa27d5e6bfefe74901111998e10701d96))


### Documentation

* **ship:** review locally in Sol rounds, then Fable structure, before PR ([#504](https://github.com/VoMinhKhoii/Kallo/issues/504)) ([05ec948](https://github.com/VoMinhKhoii/Kallo/commit/05ec9489ee3e6e0fd46e11dd344098685e786b7d))

## [1.20.0](https://github.com/VoMinhKhoii/Kallo/compare/v1.19.0...v1.20.0) (2026-10-12)


### Features

* **logging:** plate-first manual log on iOS and phone web ([#437](https://github.com/VoMinhKhoii/Kallo/issues/437)) ([95a3a47](https://github.com/VoMinhKhoii/Kallo/commit/95a3a475bcd6dab2f2a2fb5ceee026e415ed0211))
* show the sender's avatar on iOS push notifications ([#439](https://github.com/VoMinhKhoii/Kallo/issues/439)) ([269d40e](https://github.com/VoMinhKhoii/Kallo/commit/269d40ef0b9e86f4ac7805a11dd12a1c1d39cc96))


### Bug Fixes

* **mobile:** skip the avatar and nutrition fetches while signed out ([#435](https://github.com/VoMinhKhoii/Kallo/issues/435)) ([095a1c6](https://github.com/VoMinhKhoii/Kallo/commit/095a1c6c6d9f515e3dd71e793523f58f116786f0))
* **pipeline:** meal accuracy and latency — portions, review, parallel matching and Call 2 ([#438](https://github.com/VoMinhKhoii/Kallo/issues/438)) ([db58771](https://github.com/VoMinhKhoii/Kallo/commit/db58771b4e56ae322e00c03dcee328e0922f6151))

## [1.19.0](https://github.com/VoMinhKhoii/Kallo/compare/v1.18.0...v1.19.0) (2026-10-11)


### Features

* **admin:** premium console with welcome offer switch, account search and undo ([#415](https://github.com/VoMinhKhoii/Kallo/issues/415)) ([d1a73a9](https://github.com/VoMinhKhoii/Kallo/commit/d1a73a950bbb62c2d8596022e2b7b3c3cf3200cd))
* **ai:** a per-ingredient candidate selector beside Call 2 ([19ef01d](https://github.com/VoMinhKhoii/Kallo/commit/19ef01dc915db9fe433f530136933c2184d7303a))
* **ai:** Call 1 splits dishes into single foods and plans them first ([f5cf4f5](https://github.com/VoMinhKhoii/Kallo/commit/f5cf4f574c44c13ff169605137773f1a500a1102))
* **ai:** Call 1 splits dishes into single foods and plans them first ([784f2d0](https://github.com/VoMinhKhoii/Kallo/commit/784f2d03835e01431bb7970519f1fbb9e6be0aa0))
* **ai:** rank 16 candidates per ingredient with a selector beside Call 2 ([ae01aa3](https://github.com/VoMinhKhoii/Kallo/commit/ae01aa3e49825ddd63f74f484c45ad85e3d37bb9))
* **ai:** rescue a dish Call 2 rejects by splitting it into single foods ([9140fc0](https://github.com/VoMinhKhoii/Kallo/commit/9140fc02cb5c3c4c2260e944e6b9dc843ea76e43))
* **ai:** rescue a dish Call 2 rejects by splitting it into single foods ([65addd4](https://github.com/VoMinhKhoii/Kallo/commit/65addd4f7a5cf1a2c10a6de1db319811c393e6be))
* **ai:** run the meal pipeline on Claude Haiku 5.5 behind a model profile ([ce54cf0](https://github.com/VoMinhKhoii/Kallo/commit/ce54cf06b2256a5f6fffab85955742f408dc4917))
* **ai:** run the meal pipeline on Claude Haiku 5.5 behind a model profile ([b06867f](https://github.com/VoMinhKhoii/Kallo/commit/b06867f6df4ccff931645e9ff4440bf2685bafd7))
* **billing:** replace the app-level trial with 14-day welcome Premium ([395c9d4](https://github.com/VoMinhKhoii/Kallo/commit/395c9d488baae1ca7493a51f482ce773be7a67ef))
* **billing:** replace the app-level trial with 14-day welcome Premium ([18b0d30](https://github.com/VoMinhKhoii/Kallo/commit/18b0d302b43555e49fbc70bc7dfaf14516b06ec4))
* **matching:** retrieve curated food cards instead of raw table rows ([4d6962c](https://github.com/VoMinhKhoii/Kallo/commit/4d6962c846f1a443c16dae245f0bae2c30a014cd))
* **matching:** retrieve curated food cards instead of raw table rows ([0a72738](https://github.com/VoMinhKhoii/Kallo/commit/0a727389942ba9b6130a2f8cd06f1076c1b436cd))
* **mobile:** put cheat "log it again" on the relog picker band ([#424](https://github.com/VoMinhKhoii/Kallo/issues/424)) ([d23457d](https://github.com/VoMinhKhoii/Kallo/commit/d23457db6fd0595499519f6add92aa86aa29835f))
* **paywall:** end onboarding on a welcome face for complimentary Premium ([87ed2bc](https://github.com/VoMinhKhoii/Kallo/commit/87ed2bcd69cbe6c5604703f46f5589ff1d456087))
* **storage:** move uploaded files from Supabase Storage to Cloudflare R2 ([#416](https://github.com/VoMinhKhoii/Kallo/issues/416)) ([e676da4](https://github.com/VoMinhKhoii/Kallo/commit/e676da42667b5f10fa0ecb2a1ec71bf56243d31b))
* **web:** full-screen logging feed on phones ([e7b7929](https://github.com/VoMinhKhoii/Kallo/commit/e7b79297f604c61d308cef63257b7e4945bfea78))
* **web:** native-feeling mobile shell modelled on the Flutter app ([492d559](https://github.com/VoMinhKhoii/Kallo/commit/492d559bb13e9d00f9f83ff69f64efbf18f459a1))
* **web:** native-feeling mobile shell modelled on the Flutter app ([065a65a](https://github.com/VoMinhKhoii/Kallo/commit/065a65a61b7ee9b798fb41adeafe9ec402adfbfe))


### Bug Fixes

* **ai:** carry a dish's count to its parts; keep named sugar in the Call 1 rules ([2e0eab7](https://github.com/VoMinhKhoii/Kallo/commit/2e0eab7958b42df09bbd59552bff1db68c4c1e65))
* **ai:** carry Call 2's macro adjustment as an offset; no selector for estimator bakeoffs ([03a1aa8](https://github.com/VoMinhKhoii/Kallo/commit/03a1aa8d1dfa2a1486139c93f6ff84dc4c182824))
* **ai:** check the run budget before every rescue start, eager ones included ([585852d](https://github.com/VoMinhKhoii/Kallo/commit/585852d819078c8fbaaf7eaea377e191eb1386a3))
* **ai:** honour sugar-free and keep table-backed sweetened products whole ([4f0c282](https://github.com/VoMinhKhoii/Kallo/commit/4f0c282e0968782d8eb9ef010488734b8ea39c7e))
* **ai:** honour sugar-free on desserts too ([2f4f9a6](https://github.com/VoMinhKhoii/Kallo/commit/2f4f9a6f036ae125221cd8cc1fe590b36661b9c4))
* **ai:** keep a rescued dish's vessel envelope when its evidence was on the replaced ingredient ([7ff6bda](https://github.com/VoMinhKhoii/Kallo/commit/7ff6bda112d0063e0e66fbe4de831343bb4666ba))
* **ai:** keep Call 2's none, rescale macros on override, cap selector fan-out ([293f840](https://github.com/VoMinhKhoii/Kallo/commit/293f8400fdc3e9c9f12d3a5c97d06c681057b06c))
* **ai:** keep latte unsweetened and counted buns whole in the Call 1 rules ([0a81b52](https://github.com/VoMinhKhoii/Kallo/commit/0a81b52d42b01578c9009681b80034145d2ccab3))
* **ai:** keep named milk in a fruit milk bubble tea ([a69acb4](https://github.com/VoMinhKhoii/Kallo/commit/a69acb48f2c55bff5810d492cd963ebf10819c78))
* **ai:** keep per-part amounts when a counted dish splits; no default sugar in iced tea or smoothies ([bc7f604](https://github.com/VoMinhKhoii/Kallo/commit/bc7f604806e3c15af2c901b42e2d8be1e5845f60))
* **ai:** keep the cooking method and preparation notes in rescue mini-meal text ([7d2cd09](https://github.com/VoMinhKhoii/Kallo/commit/7d2cd0953e7a55702b64e485d383c124cc8a5d0e))
* **ai:** let a Call 2 retry overwrite the abandoned attempt's item_macros ([6df3a4a](https://github.com/VoMinhKhoii/Kallo/commit/6df3a4ae799ec407245bf60bb5fe3cb0bd8d8501))
* **ai:** make dish rescue mass-safe and stop it cleanly ([ac99004](https://github.com/VoMinhKhoii/Kallo/commit/ac99004836f29286808dbc861410008ca4b6614e))
* **ai:** make the Claude fallback reset stream parsers and file spend by provider ([faa9ee0](https://github.com/VoMinhKhoii/Kallo/commit/faa9ee0968150ff93a3040ebe346d2ea2741f6f8))
* **ai:** match rescue modifiers against the name on whole words ([b265b79](https://github.com/VoMinhKhoii/Kallo/commit/b265b79853d361c9938c91b88b3b86102d03a312))
* **ai:** never let the selector's grace run past Call 2's own deadline ([e5a4df4](https://github.com/VoMinhKhoii/Kallo/commit/e5a4df44b489fa269da89ff0830ac267679d3366))
* **ai:** no milk for fruit or clear-tea bubble teas ([f93c729](https://github.com/VoMinhKhoii/Kallo/commit/f93c72967ea2f947877f10e4511cd521e764e7f0))
* **ai:** override only rows Call 2's grams fit (same state and inedible share) ([624b670](https://github.com/VoMinhKhoii/Kallo/commit/624b670c4b31849e727630a1328fc5df46e84bc4))
* **ai:** put the Call 1 rules back to the benchmarked wording ([9c02b31](https://github.com/VoMinhKhoii/Kallo/commit/9c02b31b35ea8d59ec267507d0feb817e887337a))
* **ai:** recheck the run budget when a queued rescue actually starts ([97cbe1a](https://github.com/VoMinhKhoii/Kallo/commit/97cbe1adf44d20d91ecd6f714424d7b88bb4b4c3))
* **ai:** recompute a rescued dish's vessel class while keeping its container ([7f4492e](https://github.com/VoMinhKhoii/Kallo/commit/7f4492ee1883e4b3d05cdde8422d9b561eedb78e))
* **ai:** reconcile the Call 1 rules with the existing routing and examples ([8d6e0d3](https://github.com/VoMinhKhoii/Kallo/commit/8d6e0d3c7c349adef93b87ab7f870f4375f711d6))
* **ai:** rescue Call 2 uses the run's estimator; recompute rescued dishes' vessel envelopes ([5186352](https://github.com/VoMinhKhoii/Kallo/commit/518635293a651132b7b46545c73342c4251d2176))
* **ai:** rescue every verdict resolution classifies as rejected ([8019e44](https://github.com/VoMinhKhoii/Kallo/commit/8019e4421ac3b45da9ab258857fcf6cc11fae17f))
* **ai:** settle the selector inside the nutrition stage trace ([6a791d4](https://github.com/VoMinhKhoii/Kallo/commit/6a791d41f13030901dc6abcfb6759c6f90e9549c))
* **ai:** start no rescue mini-meal once the run budget is spent ([f8e2d74](https://github.com/VoMinhKhoii/Kallo/commit/f8e2d742258dcc53b8ffdfd1a863f7806bbca486))
* **ai:** stop copying a dish's count onto its parts ([afa4b1e](https://github.com/VoMinhKhoii/Kallo/commit/afa4b1e3d75b2baf1d1d0f9c59899bc3ee3f3c3f))
* **ai:** stop waiting for rescue 35 s in, leaving room for the 15 s persist deadline ([2122d14](https://github.com/VoMinhKhoii/Kallo/commit/2122d141a81404b70343362deb6a779497f979f8))
* **ai:** stop waiting for rescue 45 s into the run, inside the 60 s route budget ([6b9b4c0](https://github.com/VoMinhKhoii/Kallo/commit/6b9b4c0a8d9ff8ca613b69f867aad93dc6f0e0d9))
* **ai:** tell the selector which dish and cooking method an ingredient belongs to ([70dc288](https://github.com/VoMinhKhoii/Kallo/commit/70dc288a05f9a0e7ddc9bf2e17f8bc911d8ee24b))
* **ai:** the plan adds only the milk and sugar a drink's name implies ([15e4938](https://github.com/VoMinhKhoii/Kallo/commit/15e49381d98e34f886b5dbb2fc071b892c29d400))
* **ai:** trace the repaired Claude answer, the one the pipeline used ([a8f0ebc](https://github.com/VoMinhKhoii/Kallo/commit/a8f0ebcf0caeb569b917950412160bd71d8572e4))
* **ai:** treat the selector's meal text as escaped, untrusted data ([ffbb1c3](https://github.com/VoMinhKhoii/Kallo/commit/ffbb1c326992045c1761bc20060675e2823232aa))
* **auth:** send signed-out app visits to the sign-in dialog ([#418](https://github.com/VoMinhKhoii/Kallo/issues/418)) ([028b023](https://github.com/VoMinhKhoii/Kallo/commit/028b023a9465ea5706a7867f69a8bc96bed017be))
* **barcode:** let a v3 refresh clear a zero the old fill invented ([453fcd5](https://github.com/VoMinhKhoii/Kallo/commit/453fcd5ec332628d7b227cb01fffcc33a6666e94))
* **barcode:** read polyols and never zero-fill macros beside them ([cb08993](https://github.com/VoMinhKhoii/Kallo/commit/cb08993ebb85b5533652109a17035a1ae261e25e))
* **barcode:** read polyols and never zero-fill macros beside them ([1caafb5](https://github.com/VoMinhKhoii/Kallo/commit/1caafb55b3149f8b2f290ec453f2ee72aa3998fc))
* **billing:** let a renewing subscription own the lifecycle fields over a promo ([b519cef](https://github.com/VoMinhKhoii/Kallo/commit/b519cef8cfa541dbab6ad7d43a6b6cb9d74c69cc))
* **billing:** let complimentary Premium users still subscribe ([0e8ac14](https://github.com/VoMinhKhoii/Kallo/commit/0e8ac14d37ae4377da7dfe4562090eb11a03e4ed))
* **billing:** pick the renewing subscription and word promo expiry as free Premium ([e821fa0](https://github.com/VoMinhKhoii/Kallo/commit/e821fa09b49c487e976d9fd7862d8fe0cda80ed9))
* **billing:** reconcile a stale subscription behind a winning promo ([36b6ac1](https://github.com/VoMinhKhoii/Kallo/commit/36b6ac15765f2a856362f052efb3db9b8db75ed0))
* **cards:** delete cards removed from cards.jsonl; set search_path on every backfill connection ([a00d49d](https://github.com/VoMinhKhoii/Kallo/commit/a00d49dff67c6ab8085747371835029ec48f7544))
* **db:** put extensions on the search path in the halfvec migration; sort imports ([698c61c](https://github.com/VoMinhKhoii/Kallo/commit/698c61c1c942c028173dd74974c60c25fc0fc14f))
* **deploy:** guard the card-vector check for databases without card tables; pace the free-tier card backfill ([8e027a4](https://github.com/VoMinhKhoii/Kallo/commit/8e027a4c3fa49491f38277a3c13d5814cc0a4e07))
* **logging:** show incomplete daily totals as a floor, and fill barcode zeros ([#419](https://github.com/VoMinhKhoii/Kallo/issues/419)) ([d972438](https://github.com/VoMinhKhoii/Kallo/commit/d9724388c82522da4737af17ce27ea134e60937e))
* **matching:** apply the stated weighing basis before the card candidate cap ([0f5004a](https://github.com/VoMinhKhoii/Kallo/commit/0f5004aee0c24764617a9390c932ddc16b63c11b))
* **matching:** bound the card vector arm and keep the legacy eligibility guards ([36b57ec](https://github.com/VoMinhKhoii/Kallo/commit/36b57ecaa457dd5f72e00fcf3787c0ab111952ee))
* **matching:** bucket candidates by source code, not serial id ([0871eff](https://github.com/VoMinhKhoii/Kallo/commit/0871effc6fe1429886269b05b31a3edde6b2bb4e))
* **matching:** NFC-normalize card name tokens ([4b5a79c](https://github.com/VoMinhKhoii/Kallo/commit/4b5a79c4e77a0b5e6029f45d5c63dc9fa15f06c8))
* **matching:** one-snapshot catalog load, no late vector queries, keep the requested salt variant ([9cecad2](https://github.com/VoMinhKhoii/Kallo/commit/9cecad248499fb806076594aed606bf5c7eede5f))
* **matching:** probe for the card tables alone, re-read the catalog every 30 minutes, serve only carded rows ([df605c3](https://github.com/VoMinhKhoii/Kallo/commit/df605c381323e4b159d16dbff6a2c46a7d73bdf4))
* **matching:** retry a failed catalog refresh after a minute; document carded-only matching ([7214d1f](https://github.com/VoMinhKhoii/Kallo/commit/7214d1f0d904690f63ff03222fae8923520e8e4b))
* **matching:** store food-card vectors as halfvec to fit the free database ([ee026d3](https://github.com/VoMinhKhoii/Kallo/commit/ee026d321268dabc80cfd57cd5eb36cebb72c3df))
* **matching:** store food-card vectors as halfvec to fit the free database ([bca872d](https://github.com/VoMinhKhoii/Kallo/commit/bca872da8243a7c7245a62f6810fb76d7bfdabb6))
* **mobile:** call the paid tier Kallo Premium everywhere ([6c89b17](https://github.com/VoMinhKhoii/Kallo/commit/6c89b1722d95f8b433036162053c008755e4890c))
* **mobile:** call the paid tier Kallo Premium everywhere ([78307a6](https://github.com/VoMinhKhoii/Kallo/commit/78307a68fbde80760ef9b768fc087bb030b99f47))
* **mobile:** refetch the dashboard after re-sign-in and drop the error card ([#434](https://github.com/VoMinhKhoii/Kallo/issues/434)) ([3e4cd95](https://github.com/VoMinhKhoii/Kallo/commit/3e4cd95b7adff045aa866ab7ac72f3d64196dd9c))
* **paywall:** fill the screen with the plan table; body-size rows on big phones ([0967d74](https://github.com/VoMinhKhoii/Kallo/commit/0967d744eb1e349065dd7ac307c6461836891b57))
* **paywall:** gap above the buy band; round the yearly veil ([f8d04ad](https://github.com/VoMinhKhoii/Kallo/commit/f8d04ad065bc077e3356d4eaa1d84d84215b9b44))
* **paywall:** keep a gap between the plan table and the buy band; round the yearly veil ([8c19b8a](https://github.com/VoMinhKhoii/Kallo/commit/8c19b8a4a87abd690ca7d033527602e04bbcb304))
* **paywall:** keep today's buy band on the welcome face ([d6a40a4](https://github.com/VoMinhKhoii/Kallo/commit/d6a40a4905c6027fb7a248eb20d911a6e04a3dba))
* **paywall:** let the plan table fill the screen and read at body size on big phones ([f18e3f1](https://github.com/VoMinhKhoii/Kallo/commit/f18e3f19d051521c63666754bf9013398be72a82))
* **pipeline:** count announced item ids by normalized name, as dish slots do ([a95a803](https://github.com/VoMinhKhoii/Kallo/commit/a95a8035ced58e35adcd5cb930223fc0e121d096))
* **pipeline:** find the announced item id under any Unicode form; one fallback id per split dish ([a1f64c5](https://github.com/VoMinhKhoii/Kallo/commit/a1f64c5e829131b27aa73545b88c09dbd953391a))
* **pipeline:** keep every ingredient when Call 2 splits a dish into same-name items ([b996972](https://github.com/VoMinhKhoii/Kallo/commit/b9969723cf39ab8220643e48c9df6201e990b091))
* **pipeline:** keep every ingredient when Call 2 splits a dish into same-name items ([66ea287](https://github.com/VoMinhKhoii/Kallo/commit/66ea2876ff5dd732ba365db38cbfbb3a14311045))
* **pipeline:** match each Call 2 chunk against its own dishes ([74cbc2e](https://github.com/VoMinhKhoii/Kallo/commit/74cbc2eccc590a0dc34589138bf79f9b01bbd4ef))
* **pipeline:** read a dish's streamed id by the key final assembly uses ([1774637](https://github.com/VoMinhKhoii/Kallo/commit/17746371441bacdd366f1a035b18441bbe58a9a3))
* **pricing:** stop quoting a first-week offer from the message fallbacks ([f303ca5](https://github.com/VoMinhKhoii/Kallo/commit/f303ca5f021fd4a6aebcdcd60ec43a1bd0e1f381))
* **pricing:** stop quoting a first-week offer from the message fallbacks ([98c19e0](https://github.com/VoMinhKhoii/Kallo/commit/98c19e07b4cdcee18d4b871aa037936bfc925b40))
* **web:** no desktop-dialog flash on phones, phone-shaped Today skeleton ([cf0a148](https://github.com/VoMinhKhoii/Kallo/commit/cf0a148d716b0885e4c62e8ab52a312a83caa466))
* **web:** one mobile breakpoint, toasts clear the tab bar to 767px ([e741b29](https://github.com/VoMinhKhoii/Kallo/commit/e741b29bd1024e1d6378bcef9aa0953a511e358e))
* **web:** reserve the stacked dial height and give weight loads a retry ([03af744](https://github.com/VoMinhKhoii/Kallo/commit/03af7440ed9d1996b01c22f48a936eef27e42cbb))
* **web:** return focus to the opener when a phone sheet closes ([7ab5a8b](https://github.com/VoMinhKhoii/Kallo/commit/7ab5a8ba664bf19d151f67f84b9dd7460c25ed25))


### Performance

* **ai:** send query embeddings to the regional Vertex endpoint ([977c974](https://github.com/VoMinhKhoii/Kallo/commit/977c974feb35beceebb67f031400df86ca2d1ffb))


### Refactor

* **ai:** keep 8 candidates; the selector ranks what Call 2 sees ([f6b067a](https://github.com/VoMinhKhoii/Kallo/commit/f6b067a024315729403b5fcb7f22abebb384906e))
* **ai:** run rescue mini-meals behind the rescue module's one entry point ([ad82d42](https://github.com/VoMinhKhoii/Kallo/commit/ad82d42e8d366ee7c8fb385e502b5fc1f5a1f45c))
* **matching:** drop the folder name from cards/ file names ([52d6a7e](https://github.com/VoMinhKhoii/Kallo/commit/52d6a7e7e99d4b6a9e8bbf3c3e4da0b7c91a6baa))
* **matching:** nutrition-batch moves beside the candidate contract ([d9899d4](https://github.com/VoMinhKhoii/Kallo/commit/d9899d4f1b320f2ee812b172479b70fa7513cc55))
* **matching:** one matcher entry, single-source Call 1 query rules ([2db8f71](https://github.com/VoMinhKhoii/Kallo/commit/2db8f71e58ea458e45e32f4931cd5df1e3152fab))
* **matching:** the candidate contract lives beside the matcher entry ([7bc20ca](https://github.com/VoMinhKhoii/Kallo/commit/7bc20cae1ec9ef4130a2332cece0ae907399596d))
* **matching:** the matcher owns Call 2's whole view of a candidate ([39fa477](https://github.com/VoMinhKhoii/Kallo/commit/39fa477e306f5557507a3dc37fcc31d637e42b7a))
* **web:** tighten the mobile shell after a structure review ([d67df7f](https://github.com/VoMinhKhoii/Kallo/commit/d67df7fa5319b959c973c07428efb55330b6da91))


### Documentation

* **architecture:** add the candidate selector module ([c4a9dc0](https://github.com/VoMinhKhoii/Kallo/commit/c4a9dc0cb03ac0ccf54510a9f401bafd1ccd2cf5))
* **architecture:** add the dish rescue module ([83459a9](https://github.com/VoMinhKhoii/Kallo/commit/83459a9f44d6b493af673ff191fc251de36aaeea))
* **barcode:** state exactly when fiber and polyols veto the zero-fill ([ef4a95d](https://github.com/VoMinhKhoii/Kallo/commit/ef4a95dcfcecd7fd86b42cf4234aa3248a7d489f))
* **billing:** describe the welcome buy band as shipped ([5806e26](https://github.com/VoMinhKhoii/Kallo/commit/5806e26c4d749611053338ac7a22e900e10a6f23))
* **billing:** describe welcome premium and admin grants ([48deee0](https://github.com/VoMinhKhoii/Kallo/commit/48deee06f4e42657f70e5e32957909cc0ea7b580))
* describe Kallo by its founder on About and Contact pages ([2786b32](https://github.com/VoMinhKhoii/Kallo/commit/2786b32310ea33a95e3a4aac4c36e680e47c603e))
* describe Kallo by its founder on About and Contact pages ([440d48b](https://github.com/VoMinhKhoii/Kallo/commit/440d48bdf673b3e4cedf4e1c840c3127832d8e72))
* **web:** reflow the mobile header's doc comment ([4f8ea42](https://github.com/VoMinhKhoii/Kallo/commit/4f8ea42df7f6d9f0afb25eb5cffe95966f2f59c7))

## [1.18.0](https://github.com/VoMinhKhoii/Kallo/compare/v1.17.0...v1.18.0) (2026-09-29)


### Features

* **mobile:** Circle block & report UI, settings profile header, squircle buttons ([#401](https://github.com/VoMinhKhoii/Kallo/issues/401)) ([2c9880d](https://github.com/VoMinhKhoii/Kallo/commit/2c9880d39ea7957f30568e45e865c22cc6702840))
* **mobile:** Circle group tabs with faces, and a native group-info sheet ([a74baec](https://github.com/VoMinhKhoii/Kallo/commit/a74baec0b21ce0fab730cb818af6823de38c7631))
* **mobile:** Circle tabs carry the group's faces; the open tab opens it ([d49f7c5](https://github.com/VoMinhKhoii/Kallo/commit/d49f7c579293366be4563863dd5f72013a892a02))
* **mobile:** Circle tabs span the full width ([ebaa643](https://github.com/VoMinhKhoii/Kallo/commit/ebaa643d590f304a27b274c04764c65f4e259ff2))
* **mobile:** full-width Circle tabs, smooth group sheet, steady feed scroll ([4595c2a](https://github.com/VoMinhKhoii/Kallo/commit/4595c2aa8387a6e3341d8c57f26d3448c33955a1))
* **mobile:** rebuild the Circle group sheet as an iOS group-info page ([c9eddaa](https://github.com/VoMinhKhoii/Kallo/commit/c9eddaa4c86ca964a9adbce94574044a0345b1a3))
* **mobile:** the open Circle tab shows as many faces as its tab holds ([a85aed0](https://github.com/VoMinhKhoii/Kallo/commit/a85aed0fb8023e524a1049827f6fc3bf44c8c60c))
* **scan:** editor headers, inline errors, Save, and the fourth macro fills itself ([dbbccf3](https://github.com/VoMinhKhoii/Kallo/commit/dbbccf36be64c5aa74f1693cc57dac9b63bd6e81))
* **scan:** one swipeable scan sheet and a smarter food editor ([272d17b](https://github.com/VoMinhKhoii/Kallo/commit/272d17bf72878a70d840ba381ee10613be56c6db))


### Bug Fixes

* **circle:** keep share order for installed apps; new clients opt into eaten order ([d236430](https://github.com/VoMinhKhoii/Kallo/commit/d236430eb3f812335c7c3437308f95206bd86112))
* **circle:** keep unread on the share clock under eaten-order feeds ([0a6a7d2](https://github.com/VoMinhKhoii/Kallo/commit/0a6a7d2352cbdf692c83885e63b4f6b376917265))
* **circle:** place shared meals by when they were eaten, not shared ([0a9265b](https://github.com/VoMinhKhoii/Kallo/commit/0a9265b840cb2c1bb0ecc9f8065af4c1415a52dc))
* **circle:** poll the unread marker, and keep the share trigger off updates ([8ee5c8d](https://github.com/VoMinhKhoii/Kallo/commit/8ee5c8df8d7c204ce9c41c2190d61c7a143ea19f))
* **circle:** refresh the unread marker when a friend is removed ([4564d3e](https://github.com/VoMinhKhoii/Kallo/commit/4564d3e75f5961a25de3ea8ec5302a3b3333c2f5))
* **circle:** swipe back from Edit circle's first tab ([1d26e62](https://github.com/VoMinhKhoii/Kallo/commit/1d26e62272fd855009e0964e31847cd23511f91e))
* **ios:** ship iPhone-only for the App Store release ([215d771](https://github.com/VoMinhKhoii/Kallo/commit/215d771159f2718684575640599e9ebe60da4969))
* **logging:** cheat-slider labels no longer overlap the section title ([12b89dc](https://github.com/VoMinhKhoii/Kallo/commit/12b89dc42b1c77beacd8282b02ddb1faf4c653e7))
* **logging:** drop the Share card button; action presses are circles ([#399](https://github.com/VoMinhKhoii/Kallo/issues/399)) ([f0f6427](https://github.com/VoMinhKhoii/Kallo/commit/f0f64272d2bf0b4d6e523530d8e78cc90a3024c2))
* **mobile:** address Codex review on Circle tabs and the group sheet ([8150f6a](https://github.com/VoMinhKhoii/Kallo/commit/8150f6aee3541f81b0c3cc493d6040b184d05993))
* **mobile:** App Store polish — iPhone-only, brand printed twice, weight-axis collision, cheat-slider overlap ([b5bf9c7](https://github.com/VoMinhKhoii/Kallo/commit/b5bf9c7afb94670ab3be3a6095b330cedec10475))
* **mobile:** Back from rename no longer reopens the keyboard ([68cf500](https://github.com/VoMinhKhoii/Kallo/commit/68cf5005808789eaf784941e092353c5a2f277a1))
* **mobile:** group sheet faces sit in the header row ([11249c9](https://github.com/VoMinhKhoii/Kallo/commit/11249c98826ac9b1c218cb73e0323c38b9d164e1))
* **mobile:** only the current rename page may focus its field ([4538b47](https://github.com/VoMinhKhoii/Kallo/commit/4538b47df6c3e07c26eda87f615775db32ad27b0))
* **mobile:** scrolling the Circle feed no longer jolts the tab row ([994e00b](https://github.com/VoMinhKhoii/Kallo/commit/994e00b6e550d1e669f4a56e255fba862bbb125b))
* **mobile:** steady Circle tabs and group sheet (Codex review) ([5283316](https://github.com/VoMinhKhoii/Kallo/commit/5283316e2c855c11f73ad76710dac4b555c62f43))
* **mobile:** the group sheet slides between levels without jumping ([1f96466](https://github.com/VoMinhKhoii/Kallo/commit/1f96466c55f6ea7d2808f623e345ee44170f6a8e))
* **mobile:** VoiceOver can activate Circle tabs and group rows ([c47b325](https://github.com/VoMinhKhoii/Kallo/commit/c47b3250781c496ae7eba38f14575ef00de37b0c))
* **progress:** drop a date tick that collides with the now label ([604bb26](https://github.com/VoMinhKhoii/Kallo/commit/604bb26391fe7a7e11884cad9e397df91c4a829b))
* **scan:** check the whole character after the brand, not one UTF-16 unit ([148fcf3](https://github.com/VoMinhKhoii/Kallo/commit/148fcf360164e429bdb9edd39aae999afdc382f4))
* **scan:** don't print the brand twice when the name already carries it ([e6641b2](https://github.com/VoMinhKhoii/Kallo/commit/e6641b2592bab9f226810ff02903177db4782cf7))
* **scan:** group labels flush with their cards ([c55eda3](https://github.com/VoMinhKhoii/Kallo/commit/c55eda34b28e93c2c211facd7bffc26643a62ca3))
* **scan:** one sheet whose pages push and pop, instead of a new sheet per level ([a309c44](https://github.com/VoMinhKhoii/Kallo/commit/a309c4442ec7e732d1c2e86716e1fdf60ec1fa82))
* **scan:** settle the sheet after a pull-down that only goes back a level; reject a lone separator ([594d323](https://github.com/VoMinhKhoii/Kallo/commit/594d323323825eb88aa6d3e36f9b79b3f98a3d9f))
* **scan:** sheet gestures, name field, pull-down backdrop, camera dip ([f18b7f6](https://github.com/VoMinhKhoii/Kallo/commit/f18b7f65120bbdc7a6b9e67ae6424a8df822c926))


### Refactor

* **mobile:** one person row and one rows card for the group sheet ([261adbd](https://github.com/VoMinhKhoii/Kallo/commit/261adbdf719523df0bdffe6ead95b943e98a41bf))

## [1.17.0](https://github.com/VoMinhKhoii/Kallo/compare/v1.16.0...v1.17.0) (2026-09-28)


### Features

* add Sentry error reporting and PostHog analytics (web + mobile) ([#383](https://github.com/VoMinhKhoii/Kallo/issues/383)) ([f0b280b](https://github.com/VoMinhKhoii/Kallo/commit/f0b280b8da309be09dfe682226b03f8f592f3ed6))
* **auth:** revoke Sign in with Apple tokens on account deletion ([#391](https://github.com/VoMinhKhoii/Kallo/issues/391)) ([a22c868](https://github.com/VoMinhKhoii/Kallo/commit/a22c868f01d751e7f1fc9293570bebd68c26f080))
* **barcode:** liquids in ml, micronutrients and the product photo ([a78ba96](https://github.com/VoMinhKhoii/Kallo/commit/a78ba960b574bcdca90295e3732846e32850c1a9))
* **billing:** new pricing with a paid first week, /pricing as the purchase page ([ff9835d](https://github.com/VoMinhKhoii/Kallo/commit/ff9835d9c734bc3b36da6db0751c342d5ce0420b))
* **billing:** new pricing with a paid first week, /pricing as the purchase page ([#386](https://github.com/VoMinhKhoii/Kallo/issues/386)) ([fab35f0](https://github.com/VoMinhKhoii/Kallo/commit/fab35f0f5893e7c8b5c4e9efb0c09d6c5ed04a9b))
* **circle:** block, report and objectionable-text filter for App Store 1.2 ([#392](https://github.com/VoMinhKhoii/Kallo/issues/392)) ([6d2c1a6](https://github.com/VoMinhKhoii/Kallo/commit/6d2c1a6cec1230a1bf8ad4233f5a461137ded663))
* format tab titles as "Page / Kallo" ([#384](https://github.com/VoMinhKhoii/Kallo/issues/384)) ([d5e5799](https://github.com/VoMinhKhoii/Kallo/commit/d5e5799e0ff0dba86abb98140aa30ed7d94e53e5))
* **logging:** restyle the calendar dialog with per-day calorie rings ([e25bc39](https://github.com/VoMinhKhoii/Kallo/commit/e25bc39a34eb55a7c37f108816db5dbd8c7cfe90))
* **mobile:** iOS 26 sheet header and a shared pull-down ([98a27f3](https://github.com/VoMinhKhoii/Kallo/commit/98a27f35efff4b06b686d2f416f35e5ab7df3de0))
* **mobile:** launch intro — the black K clacks Kallo into place ([#398](https://github.com/VoMinhKhoii/Kallo/issues/398)) ([a96d73a](https://github.com/VoMinhKhoii/Kallo/commit/a96d73a84eb8b7937f1f90f6e6b70d9b26cdad81))
* **mobile:** settings sub-pages reuse the onboarding steps, with native chrome ([#385](https://github.com/VoMinhKhoii/Kallo/issues/385)) ([6ef879a](https://github.com/VoMinhKhoii/Kallo/commit/6ef879a3f6ca33f298b58bb5c00d3ddf8dd1589d))
* **next:** upgrade to Next.js 16.3.6 and adopt Instant Navigations (KALLO-01) ([5c8a407](https://github.com/VoMinhKhoii/Kallo/commit/5c8a4072c78b5e17c5f4eb05427d1f21d233e879))
* **nutrition-label:** keep scanned label photos with their scan outcome ([#394](https://github.com/VoMinhKhoii/Kallo/issues/394)) ([2181092](https://github.com/VoMinhKhoii/Kallo/commit/2181092da0bd6a2eb1ccdd1a9447b30ce734d5fe))
* **privacy:** ask for AI-processing consent before the first AI request ([#393](https://github.com/VoMinhKhoii/Kallo/issues/393)) ([a7af2f1](https://github.com/VoMinhKhoii/Kallo/commit/a7af2f17782c9ec2ddf1fead9c816f7b7d0ff1de))
* **scan:** enriched barcode data and the redesigned scanner (iOS + web) ([b5691e3](https://github.com/VoMinhKhoii/Kallo/commit/b5691e32e6a7f79198466fc8ab3195e3060ec7de))
* **scan:** full-screen scanner with results over the frozen camera ([4b032f5](https://github.com/VoMinhKhoii/Kallo/commit/4b032f59a8b832f6c0660fe7154d4621880820e5))
* **scan:** the web scanner, anchored on the iOS one ([8b8eef9](https://github.com/VoMinhKhoii/Kallo/commit/8b8eef995d6cdd5e911f3ef3295f725ab9120df4))
* **security:** enforce a Content-Security-Policy compatible with prerendered shells ([54c8bd4](https://github.com/VoMinhKhoii/Kallo/commit/54c8bd427cda037c12bdf01a4dfd4bdbb97b53cb))
* **security:** enforce a Content-Security-Policy compatible with prerendered shells ([f943211](https://github.com/VoMinhKhoii/Kallo/commit/f943211bc1174fd94bf47c654544632da92a670f))


### Bug Fixes

* **account:** export allowlisted Auth identity data; index chat and coach lookups ([bd5f2a8](https://github.com/VoMinhKhoii/Kallo/commit/bd5f2a8bc7f0668c2e5c2dd646b920615ea205bb))
* **account:** export every user-linked record in "Export my data" ([a3d3fc0](https://github.com/VoMinhKhoii/Kallo/commit/a3d3fc06bce02fb34d78df238390d24221b9b10e))
* **account:** export friendships.acceptedAt; guard export coverage per column ([4e4d30b](https://github.com/VoMinhKhoii/Kallo/commit/4e4d30b636c25a206458e349de29a5a0538bdce7))
* **account:** index the user columns the data export filters by ([7466055](https://github.com/VoMinhKhoii/Kallo/commit/746605521763d028ee59dba1d0a7fbd5f819e56b))
* **account:** regenerate the export index migration after main; export auto-share consent time ([113af49](https://github.com/VoMinhKhoii/Kallo/commit/113af4942ff9fea9f7aa274d5538a2c2ec5f3a77))
* **api:** align OpenAPI with runtime and validate chat-group bodies ([537207e](https://github.com/VoMinhKhoii/Kallo/commit/537207e6cfebe617e09d40e1d3359a8dcad183bc))
* **api:** answer a retried one-shot log as already saved ([4d5a7b0](https://github.com/VoMinhKhoii/Kallo/commit/4d5a7b08fb22092f9924823cf2c656469c2a2327))
* **api:** authenticate day-complete before reading its body ([be47994](https://github.com/VoMinhKhoii/Kallo/commit/be479941909a2cc467db84257c22c1f5d4b663c2))
* **api:** document 413 on every byte-capped operation ([f7ce06c](https://github.com/VoMinhKhoii/Kallo/commit/f7ce06c5f81aebb4b6a11b3b83e146752d12fc32))
* **api:** document analyze-meal's 413 and follow helpers in the 413 guard ([32ffb9e](https://github.com/VoMinhKhoii/Kallo/commit/32ffb9e52e3267f6eef1bdd4dcfb436ba0319fab))
* **api:** map bad input to 400/401/409/413 instead of retryable 500 ([903ab9f](https://github.com/VoMinhKhoii/Kallo/commit/903ab9fc1e7163def02f2f42e761a7732f59c54c))
* **api:** mark the macro-card PNG response as binary ([55c6147](https://github.com/VoMinhKhoii/Kallo/commit/55c6147bf49dc27613a75b225de6f8644d45ceef))
* **api:** model the analysis SSE body as text and document every error code ([462a8bf](https://github.com/VoMinhKhoii/Kallo/commit/462a8bf6c39662b89b5f4c944cd8b352f2d09b12))
* **api:** serialize every analyze-meal pre-stream failure and keep nutrition tz optional ([b771cd3](https://github.com/VoMinhKhoii/Kallo/commit/b771cd372513831222ca17549ea90f5c13baea6d))
* **api:** throw away a one-shot log's staged row on any failed confirm ([6c5e818](https://github.com/VoMinhKhoii/Kallo/commit/6c5e81814d7e1a6bb7fe12ace18e48386f8c0c9f))
* **app:** clear transient results when a kept-alive page is revealed ([4d08f74](https://github.com/VoMinhKhoii/Kallo/commit/4d08f74615efbfac1da63812ccd3721c2c87abce))
* **app:** re-sync kept-alive state when its props or URL change ([6e18fe0](https://github.com/VoMinhKhoii/Kallo/commit/6e18fe0f6c7efbdf2c27e39ae6039b195a64f93f))
* **auth-proxy:** canonicalize proxied paths and stop leaking the origin host ([93ad5ed](https://github.com/VoMinhKhoii/Kallo/commit/93ad5ed85ec49bfb60245fafa8862b5070b1b282))
* **auth:** mark the session cookie Secure and cap its lifetime under HSTS ([2fe58be](https://github.com/VoMinhKhoii/Kallo/commit/2fe58be297aec42cacb8416ea4765e39031fc775))
* **auth:** measure the password minimum in UTF-8 bytes like GoTrue ([8bbee13](https://github.com/VoMinhKhoii/Kallo/commit/8bbee137bcf6bd5ff4ebb0ce2ea416043c5eea80))
* **auth:** say how accented letters count toward the password limits ([507620f](https://github.com/VoMinhKhoii/Kallo/commit/507620f945a813de5db0047eaa71f68732e71f7f))
* **auth:** sync the password policy to 8+ characters with letters and digits ([970794b](https://github.com/VoMinhKhoii/Kallo/commit/970794bbdde672136b9b7a582cbae9ca4ba6d756))
* **avatars:** route every avatar write through server processing ([8b3d46a](https://github.com/VoMinhKhoii/Kallo/commit/8b3d46a89349714813401c9783e9dfd3d55a7a1d))
* **build:** keep test files out of the next build type-check ([ae3c7d4](https://github.com/VoMinhKhoii/Kallo/commit/ae3c7d481d1cb8847bb531a5501768b40abd5bb9))
* **circle:** default auto-share off and hide shares made before a friendship ([18d24f2](https://github.com/VoMinhKhoii/Kallo/commit/18d24f2a1e311c980e8e7d3817687eb59d3c4595))
* **circle:** stamp friendships.accepted_at at the status flip ([4481f44](https://github.com/VoMinhKhoii/Kallo/commit/4481f442fbb6bcb0b14571195a7847bc32a1f144))
* **dashboard:** ignore week-strip taps on the first-run dashboard ([#397](https://github.com/VoMinhKhoii/Kallo/issues/397)) ([5c5e558](https://github.com/VoMinhKhoii/Kallo/commit/5c5e558c901ba9f3350c619564ac5d9bd67093f2))
* **gauge:** stop the kcal dial reading as eaten/remaining swapped ([#396](https://github.com/VoMinhKhoii/Kallo/issues/396)) ([dfdd74c](https://github.com/VoMinhKhoii/Kallo/commit/dfdd74cefa73cde484774a35db97e594c669149b))
* **pricing:** clear a finished checkout on reveal and visitor change ([74f50b1](https://github.com/VoMinhKhoii/Kallo/commit/74f50b185a8343ac329e4952f6818e5e8435b9d7))
* **pricing:** hide the beta note beside a checkout status ([097585b](https://github.com/VoMinhKhoii/Kallo/commit/097585b90c161cf1d7866c0c3b457916f7450127))
* **pricing:** keep unresolved payments on reveal; drop stale-account results ([d94c42d](https://github.com/VoMinhKhoii/Kallo/commit/d94c42df44585acb55829b2398186aad12a00c6f))
* **scan:** log the barcode amount the result showed, not a rounded one ([16b6e78](https://github.com/VoMinhKhoii/Kallo/commit/16b6e785209160de577abe324ab1beb623bff27f))
* **security:** log CSP report URLs as route templates, not raw paths ([82a7b34](https://github.com/VoMinhKhoii/Kallo/commit/82a7b3418576bd75b7ae2747746d98a486acd8c2))
* **security:** redact CSP report paths by route position, not spelling ([501c557](https://github.com/VoMinhKhoii/Kallo/commit/501c55742f74e3e46b2d2c4ba35da39fb3f30274))
* **settings:** drop Google Play from the iOS delete-account warning ([#389](https://github.com/VoMinhKhoii/Kallo/issues/389)) ([3f5c69e](https://github.com/VoMinhKhoii/Kallo/commit/3f5c69e5c012d73764598e67319402bca3dc9439))


### Performance

* **ai:** track AI spend per call and cut meal-analysis cost 11% ([#395](https://github.com/VoMinhKhoii/Kallo/issues/395)) ([be89eb1](https://github.com/VoMinhKhoii/Kallo/commit/be89eb1d67d8385ba775460d8a5fe1f17210d257))


### Refactor

* **logging:** one measureDay reading for the calendar's ring and label ([68b38cb](https://github.com/VoMinhKhoii/Kallo/commit/68b38cbb978f6b85024b23edc3bfc8997adb61fe))
* **scan:** let the folders carry the names ([c762e31](https://github.com/VoMinhKhoii/Kallo/commit/c762e31171e60e61d05be48b411535c603a0d75b))


### Documentation

* **circle:** tighten the accepted_at clock note ([02d05b2](https://github.com/VoMinhKhoii/Kallo/commit/02d05b2e22ca1f5f626859f63124d127cff371d4))
* **email:** add staged SPF/DMARC enforcement runbook (KALLO-04) ([809c52e](https://github.com/VoMinhKhoii/Kallo/commit/809c52e9d69447a8fa6055bebdde5ae81f7d4312))
* **email:** treat DMARC quarantine as availability-affecting ([27854e9](https://github.com/VoMinhKhoii/Kallo/commit/27854e95e01917c570cc58225cb3bf3a66de91cf))
* **legal:** cover label photos, AI consent, reports and Apple tokens in the privacy policy ([#390](https://github.com/VoMinhKhoii/Kallo/issues/390)) ([b0a9822](https://github.com/VoMinhKhoii/Kallo/commit/b0a9822df55c3e8b1b61d9edf55d72de1b1e64b7))

## [1.16.0](https://github.com/VoMinhKhoii/Kallo/compare/v1.15.0...v1.16.0) (2026-09-23)


### Features

* **circle:** confirm before accepting or dismissing a meal-share offer ([9eed755](https://github.com/VoMinhKhoii/Kallo/commit/9eed755c087d1885f6ecb7e4fbf67c483c4bb62e))
* **circle:** one reply pill, a centred empty state and pull-to-refresh ([6b03e8e](https://github.com/VoMinhKhoii/Kallo/commit/6b03e8e471b7c358762b170bba0270a1c6fec260))
* **circle:** rebuild the thread reply surface on mobile and web ([4a58cd2](https://github.com/VoMinhKhoii/Kallo/commit/4a58cd27258b2528869574a513290655d999af1d))
* **dashboard:** plot weight by calendar day and restyle to a rounded spline ([9a49075](https://github.com/VoMinhKhoii/Kallo/commit/9a490757b9e3d326d07525a9f1825d00a3d5b042))
* **dashboard:** plot weight by calendar day and restyle to a rounded spline ([c38b80b](https://github.com/VoMinhKhoii/Kallo/commit/c38b80bd6add227ae9910410041d02d533173428))
* **db:** meal_share_invites.copy_factor ([656bf4d](https://github.com/VoMinhKhoii/Kallo/commit/656bf4de8bab4524cdbdc09f6bdb4d40da793014))
* **logging:** add a calendar picker to the timeline sidebar ([8cec058](https://github.com/VoMinhKhoii/Kallo/commit/8cec058b6921960ef7b3aa180efc391a9c909d08))
* **logging:** let the desktop timeline reach an unlogged day ([661a5cc](https://github.com/VoMinhKhoii/Kallo/commit/661a5cc28d6c94edb3e0b1da1afc8bf91704747d))
* **logging:** open the calendar as a dialog instead of a popover ([c7af872](https://github.com/VoMinhKhoii/Kallo/commit/c7af872ed2c1d65247edbe12b141d8b72f83a96a))
* **logging:** per-day totals, a calendar picker, and one voice on the meal turn ([2bbda7f](https://github.com/VoMinhKhoii/Kallo/commit/2bbda7f3247d2bd162e9f4d401af047cf3f9940c))
* **logging:** show each day's calorie total in the timeline ([191c4e9](https://github.com/VoMinhKhoii/Kallo/commit/191c4e9721bd2b5f6387f02af2c1485939b6cc6d))
* **mobile:** cheat-meal sharing, and the copy-only share sheet ([a6d4bc9](https://github.com/VoMinhKhoii/Kallo/commit/a6d4bc9bc6a8ae2b5447ac2075876ca3dea79ce9))
* **mobile:** draw real squircles, and take CupertinoSwitch directly ([5502ebb](https://github.com/VoMinhKhoii/Kallo/commit/5502ebbc3346247abd00be1470bb3313baf5725c))
* **mobile:** give the eight silent controls their iOS haptic ([29664d6](https://github.com/VoMinhKhoii/Kallo/commit/29664d69d01673f49bb583edca54e5e5b8ba52a9))
* **mobile:** portion battery ([610ebc2](https://github.com/VoMinhKhoii/Kallo/commit/610ebc2eaecfbd03b246f177f3eebe8074fbc5bf))
* **mobile:** remove non-nativeness from custom components ([62967cd](https://github.com/VoMinhKhoii/Kallo/commit/62967cdedb0885b61fef87f5d8b29db96569f779))
* **mobile:** rewrite the share sheet around the portion battery ([f4fdc1f](https://github.com/VoMinhKhoii/Kallo/commit/f4fdc1f3ec75521356b94f4fb95a2f8fc3f62f93))
* **mobile:** split parts logic ([8baab2d](https://github.com/VoMinhKhoii/Kallo/commit/8baab2d881ec111c4522b329ea65b290369e2dab))
* **mobile:** splits on the wire, and the undo mutation ([a01bc6c](https://github.com/VoMinhKhoii/Kallo/commit/a01bc6cc80eb99161495a73d7b9ce60fa81a3cf7))
* **mobile:** Threads-shaped invite card, no status chips ([108e08d](https://github.com/VoMinhKhoii/Kallo/commit/108e08d271330c4d18e580445c8b91e3b4645d2c))
* remove the sugar-in-braised-dishes cooking preference ([167d7b8](https://github.com/VoMinhKhoii/Kallo/commit/167d7b88974fe9f1dcf7ac0caf61d983fd3eae29))
* remove the sugar-in-braised-dishes cooking preference ([b5c09a8](https://github.com/VoMinhKhoii/Kallo/commit/b5c09a88d560ffd0a790e4388f46afa5a1141f5d))
* **social:** accept honours copy_factor ([044d71f](https://github.com/VoMinhKhoii/Kallo/commit/044d71f89361c4fc1484e3920a35365ef68dc587))
* **social:** discarding a staged cheat card hands the offer back ([966499d](https://github.com/VoMinhKhoii/Kallo/commit/966499d79cf3d15c34b7cff236ff1934ce734816))
* **social:** make a shared cheat meal read as one in the circle feed ([b92556a](https://github.com/VoMinhKhoii/Kallo/commit/b92556a1c991a56313411e4f406337d92d4c795e))
* **social:** share a cheat meal to a friend, amount set by the recipient ([eddefe7](https://github.com/VoMinhKhoii/Kallo/commit/eddefe7fdd82b55610f922874b6b9b58bc8951c4))
* **social:** share a cheat meal, keep the original time, stack the invite inbox ([629e475](https://github.com/VoMinhKhoii/Kallo/commit/629e475759f96e44d699979073039e6d5682f2b7))
* **social:** split parts maths ([777772e](https://github.com/VoMinhKhoii/Kallo/commit/777772e11efdeec81e548041b8d5f404eae79c52))
* **social:** stack pending meal offers into one deck ([7a0bf62](https://github.com/VoMinhKhoii/Kallo/commit/7a0bf62cf9324b8db3cdf8b5983f8e7d550445ba))
* **social:** undo a meal share ([12a50ab](https://github.com/VoMinhKhoii/Kallo/commit/12a50abcc79a8a3c9fb8483a44eaf5e7f380bce5))
* **social:** uneven meal splits ([8433ac1](https://github.com/VoMinhKhoii/Kallo/commit/8433ac1cafaa5bda469d436e38d3329a086d9efc))
* **social:** uneven meal splits on the portion battery ([4ed1807](https://github.com/VoMinhKhoii/Kallo/commit/4ed180773a3d7233aa7602f736ddaad1ccdf1882))
* **web:** share dialog and activity row on the portion battery ([e23d047](https://github.com/VoMinhKhoii/Kallo/commit/e23d0477ecb2700d09faea939f4b4caf82327e93))


### Bug Fixes

* address Codex review on the invite confirm and discard test ([dacfaa7](https://github.com/VoMinhKhoii/Kallo/commit/dacfaa765f3affbb479a5dadcfadbfc2d38beba9))
* **circle:** a failed refresh keeps the post, and the pull waits for it ([b1bf6f1](https://github.com/VoMinhKhoii/Kallo/commit/b1bf6f17f061d0b4e48016ca7e7aac0abafcc42c))
* **circle:** a send button a screen reader can actually activate ([d6f1499](https://github.com/VoMinhKhoii/Kallo/commit/d6f149925773d76ca0a050b7ffc2b4e53666fc10))
* **circle:** a swapped-in thread opens at its own top ([50428db](https://github.com/VoMinhKhoii/Kallo/commit/50428db851e3c918c098e1ca2cf5ef930ef63cc2))
* **circle:** hold the thread's post across a refetch underneath it ([84d6e31](https://github.com/VoMinhKhoii/Kallo/commit/84d6e31e9e63d4f759d26196d52d6476f7434dee))
* **circle:** key the reply dock on the share, not the whole thread ref ([db8dbb0](https://github.com/VoMinhKhoii/Kallo/commit/db8dbb02ca44c8301992436abe3cd596e2283263))
* **circle:** nothing from one thread survives into another ([053ad67](https://github.com/VoMinhKhoii/Kallo/commit/053ad67349da4635808b4b9cd47aae7fc6af2460))
* **circle:** refresh only the source the thread page is reading ([9e00da8](https://github.com/VoMinhKhoii/Kallo/commit/9e00da84d77e640b8c829b95c27e292b07486cd1))
* **circle:** the send button stands as tall as the field it sends ([09b12a7](https://github.com/VoMinhKhoii/Kallo/commit/09b12a76865eb12808bb3e838dd8f771576772d0))
* **circle:** the send glyph drops one tier, primary to action ([3c8c269](https://github.com/VoMinhKhoii/Kallo/commit/3c8c26958285baf12d9d805c8053e279d9c7ff84))
* **circle:** the share is the thread page's identity, not the whole ref ([73b9d2e](https://github.com/VoMinhKhoii/Kallo/commit/73b9d2e2b38969081832ef1797ef8bd7d6222751))
* **circle:** uniform inset in the reply pill, send button outside it ([713eb69](https://github.com/VoMinhKhoii/Kallo/commit/713eb69e1c4a6dd489e9719deff99a0cd6d52f94))
* defer the sugar_braised column drop to a follow-up deploy ([e9a8ab7](https://github.com/VoMinhKhoii/Kallo/commit/e9a8ab77a1e2ced749ed68cf60e6222aeb7ee478))
* generate the copy_factor migration through Drizzle; restore mobile docs ([430cfc4](https://github.com/VoMinhKhoii/Kallo/commit/430cfc46ae1e362aac1306cb0053ad68dcb5df12))
* **logging:** agree on the abandoned horizon; clear the parked day on sign-out ([7f5f42d](https://github.com/VoMinhKhoii/Kallo/commit/7f5f42d58c320cff21a4a8ea1213b56bf778f6c3))
* **logging:** agree with the feed on which staged cards are live ([9e6c6f6](https://github.com/VoMinhKhoii/Kallo/commit/9e6c6f601161580c5e107d5745497ddc5c26dfe9))
* **logging:** drop the day total when a pending card shares the day ([182ba98](https://github.com/VoMinhKhoii/Kallo/commit/182ba982a8d68996f39389ee691f30554bb30b2f))
* **logging:** give the meal card's expand toggle a real touch target ([e3673c8](https://github.com/VoMinhKhoii/Kallo/commit/e3673c823159c1bf6c85db4719bc649759bc9ac4))
* **logging:** localize the calendar and refresh totals after an edit ([d26585f](https://github.com/VoMinhKhoii/Kallo/commit/d26585fffb93c499b375c44b53c0f9e08c4d7c5e))
* **logging:** localize the labels DayPicker writes, not just the dates ([3e70aaa](https://github.com/VoMinhKhoii/Kallo/commit/3e70aaafef294b5276db9bd4e2cf47e888e5188b))
* **logging:** never report a partial day total as a complete one ([ec2795e](https://github.com/VoMinhKhoii/Kallo/commit/ec2795ecb26f59a3ad1c8cbd6c5357e606583740))
* **logging:** put the meal turn on one voice and one body size ([5e2c15d](https://github.com/VoMinhKhoii/Kallo/commit/5e2c15ddaa6c2138e0a4dbcdf696ee911caccde8))
* **logging:** read the scan boundary off the probe row ([689791a](https://github.com/VoMinhKhoii/Kallo/commit/689791a94d041075f8a51b5dd2c90daa7d15a1ae))
* **logging:** read the timeline's three scans from one snapshot ([4ea6ddc](https://github.com/VoMinhKhoii/Kallo/commit/4ea6ddc214302b2b9067748e35c0ea32bc93207e))
* **logging:** reconcile the day read with the sweep running beside it ([c5154b6](https://github.com/VoMinhKhoii/Kallo/commit/c5154b65543c53ad5ad826a188c45ac138fae7bb))
* **logging:** share one definition of a renderable staged card ([2010bea](https://github.com/VoMinhKhoii/Kallo/commit/2010bea87da958026cab4b0568d8829c4cf4df6f))
* **logging:** start the calendar's week on Monday ([b0c52d6](https://github.com/VoMinhKhoii/Kallo/commit/b0c52d6b350ccf07cb7a0a4ce6c2aa3a84f5c72d))
* **logging:** take the union of both pending scans ([47fc10e](https://github.com/VoMinhKhoii/Kallo/commit/47fc10ec78ad109fcdf7afcd2921686dfa5ab560))
* **mobile,social:** the confirmation toast never rendered; scope undo's delete ([0bc8652](https://github.com/VoMinhKhoii/Kallo/commit/0bc865213f7c166fb82841020558e383ce79d5ab))
* **mobile:** a discard or delete survives leaving the feed during undo ([8696cf1](https://github.com/VoMinhKhoii/Kallo/commit/8696cf108e36862c7b67f1a0e003404613c3a537))
* **mobile:** act on the pre-PR review — two real bugs and four bad abstractions ([5cabdfc](https://github.com/VoMinhKhoii/Kallo/commit/5cabdfca40417e6975ea50ff382621be9ee18983))
* **mobile:** battery cells rendered at zero height; use the app's icon set ([565c8c8](https://github.com/VoMinhKhoii/Kallo/commit/565c8c879f2e109bd4303093349037e21a63db67))
* **mobile:** carry drags into the switch's expanded tap target ([f6076cf](https://github.com/VoMinhKhoii/Kallo/commit/f6076cf366b8931e18a07f7ec55dcdd770ecabad))
* **mobile:** format onboarding.dart after the sugar_braised removal ([5163ac1](https://github.com/VoMinhKhoii/Kallo/commit/5163ac1a7101b401bb80eb914e4145f00928d97b))
* **mobile:** give the toast its exit curve, and a way to be dismissed ([78bc298](https://github.com/VoMinhKhoii/Kallo/commit/78bc298f6c9c0643495c3d008638a6d37f4d785d))
* **mobile:** land the pace ruler's fling on a graduation in one motion ([66df508](https://github.com/VoMinhKhoii/Kallo/commit/66df508f4d3258904e381a0d166202aed6716b04))
* **mobile:** make the 44pt switch band real, and stop the double tick ([9a2179f](https://github.com/VoMinhKhoii/Kallo/commit/9a2179f4cb93a7bbab031744ba4fd3218fc3f7fc))
* **mobile:** reach the 44pt floor, dismiss the keyboard on drag, drop the tooltip ([56d3991](https://github.com/VoMinhKhoii/Kallo/commit/56d3991f4d992ccb6cb5ce22a2f69fa881773b9b))
* **mobile:** stop the switch claiming taps meant for its whole row ([f79e9d3](https://github.com/VoMinhKhoii/Kallo/commit/f79e9d372ddbfed8ab537e85892516f1a67c1066))
* **mobile:** toast is a squircle, not a stadium ([11f7ba9](https://github.com/VoMinhKhoii/Kallo/commit/11f7ba9b62b4f85e1b6cb66f2673380ea4ac62a0))
* refine weight and settings interactions ([20e8e54](https://github.com/VoMinhKhoii/Kallo/commit/20e8e544ecd896b08778ce658a7d088d73d9f929))
* refine weight and settings interactions ([c6f89fc](https://github.com/VoMinhKhoii/Kallo/commit/c6f89fc976048db4aec49c6bb4ef7fbed94b6089))
* **share:** keep the dialog inside its card, and put faces on the pins ([779ad72](https://github.com/VoMinhKhoii/Kallo/commit/779ad722e72830f97a245a1ccdbf79eb08d5518f))
* **share:** keep the dialog inside its card, and put faces on the pins ([a5c5bec](https://github.com/VoMinhKhoii/Kallo/commit/a5c5bec709baa21663e97f641c7867b5c9c1afcf))
* **share:** keep the pin's own glyph when a photo is loading or gone ([f9d324c](https://github.com/VoMinhKhoii/Kallo/commit/f9d324c0c01535b0d377eed439c8cf01b985a459))
* **share:** whole-portion meter, removal, retry, and the add-friends CTA ([a1d8e8f](https://github.com/VoMinhKhoii/Kallo/commit/a1d8e8f2dbe59ecbbfa7f7d8b90331e70e3ac0ee))
* **social:** a re-share reaches a friend who deleted their accepted copy ([7e01e4a](https://github.com/VoMinhKhoii/Kallo/commit/7e01e4a6bc1887f06c7857c7be8a0fcf705ebe93))
* **social:** act on the close-out review — a guard that caused the bug it prevented ([27c5a15](https://github.com/VoMinhKhoii/Kallo/commit/27c5a15ae271f828f6c2acf8f1bdca91b53da5cd))
* **social:** act on the codex review — two caches that hid a completed write ([d832b8b](https://github.com/VoMinhKhoii/Kallo/commit/d832b8bb2daa2bfb0f9c214ac358a6d3842e133a))
* **social:** act on the deck review — one bug that hid the feature ([5dcc342](https://github.com/VoMinhKhoii/Kallo/commit/5dcc34291b9919af34bc07a2308a329c03618948))
* **social:** act on the pre-PR review — two real bugs and a vacuous test ([8becbf2](https://github.com/VoMinhKhoii/Kallo/commit/8becbf241ba3568c26ec0704db352e52b607c3c7))
* **social:** close the undo bypass and the dead-ref undo ([740eb2f](https://github.com/VoMinhKhoii/Kallo/commit/740eb2f96ac26b27fcff2837c757b47215ab167f))
* **social:** five correctness bugs codex found in adversarial review ([01e6c65](https://github.com/VoMinhKhoii/Kallo/commit/01e6c6523f77acc46bf8bcbfae923fd7504dac73))
* **social:** keep the original meal's time on an accepted share ([f20cad8](https://github.com/VoMinhKhoii/Kallo/commit/f20cad8df4969b99491a5aed18e6ead27f5702bf))
* **social:** re-shared meals come back, and confirm before accept/dismiss ([1f3e2e2](https://github.com/VoMinhKhoii/Kallo/commit/1f3e2e27d01c6d0a1471d5bde5fb482ca62b93c9))
* **ui:** put dialog footer buttons side by side at every width ([ed3c723](https://github.com/VoMinhKhoii/Kallo/commit/ed3c7235da97be5ec658ef9fb608cc3ffccb0f28))


### Performance

* **logging:** bound the timeline's staged-card scan ([c8c69a1](https://github.com/VoMinhKhoii/Kallo/commit/c8c69a109cbfbb7558b4af5f2d67156777b5950b))


### Refactor

* **circle:** one home per number, and a disabled send button that stays quiet ([2c72367](https://github.com/VoMinhKhoii/Kallo/commit/2c7236703e5535699d91ca8ec07f55f605056a5d))
* **dashboard:** let the empty weight plot speak for itself ([b72170c](https://github.com/VoMinhKhoii/Kallo/commit/b72170cc27c8834dfebb45645d7f558b116199a1))
* **logging:** delete the pipeline this branch orphaned ([fa350b2](https://github.com/VoMinhKhoii/Kallo/commit/fa350b269144a67c4dfc700ffc4c7a66ccd9c4e9))
* **logging:** name what the timeline knows about a day ([29ba897](https://github.com/VoMinhKhoii/Kallo/commit/29ba897d88a5caf2e52d41e3303f335669cf6ae8))
* **logging:** name what the timeline knows about a day ([c929388](https://github.com/VoMinhKhoii/Kallo/commit/c929388574d7d1a32dae2df554489962ea929157))
* **logging:** split the timeline's date index out of load-meals ([ee53b10](https://github.com/VoMinhKhoii/Kallo/commit/ee53b10d7c874623e8cbce3a97dea6b55395a7fc))
* **meals:** copyMealVerbatim takes any positive factor ([c36bfd8](https://github.com/VoMinhKhoii/Kallo/commit/c36bfd8b3b5334af65f23d0af96a413a6fd7e191))
* **mobile:** KalloButton into its own file, per the size gate ([c8dc84d](https://github.com/VoMinhKhoii/Kallo/commit/c8dc84d8e3e00c0467045e79f291ae546e21219b))
* **mobile:** shared portion primitives, and break the import cycle ([d2f9234](https://github.com/VoMinhKhoii/Kallo/commit/d2f9234e17fe3839e4e1e6e7fde2bd21ab725d47))
* **mobile:** swap every Material spinner for CupertinoActivityIndicator ([b10b227](https://github.com/VoMinhKhoii/Kallo/commit/b10b2274b8cac036d6919e883707ca1f27fae2d8))
* **mobile:** the invite action is a KalloButton, not a bespoke pill ([e17f7bd](https://github.com/VoMinhKhoii/Kallo/commit/e17f7bd44c51c5dd1c5c43ba19032b079170a825))
* simplify the invite confirm and undo-window delete paths ([d8b326f](https://github.com/VoMinhKhoii/Kallo/commit/d8b326f009c7d9735e9277e77ac9c7d18d3ab0a0))
* **social:** a cheat post is an ordinary post with a chip ([a8a3988](https://github.com/VoMinhKhoii/Kallo/commit/a8a398811a08cdf6f30d9a756940b378c2540aae))
* **social:** a cheat post is the chip, the meal and one figure ([9823d57](https://github.com/VoMinhKhoii/Kallo/commit/9823d57e75176cf8ee0fd6e5deed2b3bf4f86e05))
* **social:** allocation is domain logic, not transaction orchestration ([9fd17fb](https://github.com/VoMinhKhoii/Kallo/commit/9fd17fb482d40879f1eafefb35258b0cca2fc896))
* **social:** one claim path for both ways of taking an invite ([a19ec15](https://github.com/VoMinhKhoii/Kallo/commit/a19ec151cd2b7963edde3cc277ec9e9ad71e4a1e))
* **social:** undo a meal share by not sending it yet ([ca6ddb9](https://github.com/VoMinhKhoii/Kallo/commit/ca6ddb97d7ffdaff1b9a2fdfb3ac02c3518c8ebd))
* split the share surfaces into focused units ([5893912](https://github.com/VoMinhKhoii/Kallo/commit/589391267d47536a16bcf70eeb4e53d8f5b67f58))
* **web:** hooks into hooks/, and stop repeating the folder name ([cfae28d](https://github.com/VoMinhKhoii/Kallo/commit/cfae28dcf55ed16214ce9c33623192003242713f))
* **web:** partsAfterDrag belongs in the splits module, not a component ([310c4cd](https://github.com/VoMinhKhoii/Kallo/commit/310c4cd7c4df9f7fd9207a3b5c0e71105e82336f))
* **web:** the draft owns the wire format, the submit hook coordinates ([d26cfb6](https://github.com/VoMinhKhoii/Kallo/commit/d26cfb6bf79795442cfe5708ac4461e09e539dc7))
* **web:** use the primitives that already exist ([5ab2534](https://github.com/VoMinhKhoii/Kallo/commit/5ab2534a4f27f5417ffbb36df50939d00df236dc))


### Documentation

* **design:** bright seats, removable faces, add-only friend list ([5a75157](https://github.com/VoMinhKhoii/Kallo/commit/5a75157f9623118c7970b350239f2c8861dafcaf))
* **design:** four native directions for the share sheet, plus chip removal ([8f6cd35](https://github.com/VoMinhKhoii/Kallo/commit/8f6cd35c43ce15b1283e9e8279022d3bf477bd6b))
* **design:** full state matrix for the share flow, mobile and web ([caf896a](https://github.com/VoMinhKhoii/Kallo/commit/caf896a106018d1ff76ef143dc5b1cd771413a39))
* **design:** grip rest/hold/drag states, and the surface-state adoption audit ([a2f2c77](https://github.com/VoMinhKhoii/Kallo/commit/a2f2c77c558315ccc6b46635d61c6511c02d3faa))
* **design:** meal-share flow board — current vs proposed, mobile + web ([8e96147](https://github.com/VoMinhKhoii/Kallo/commit/8e9614709c3398343eeaa2b9218bc68a6c74f758))
* **design:** native pass — pill notch, lifted pins, house error states, squircle audit ([13f121f](https://github.com/VoMinhKhoii/Kallo/commit/13f121fa438ad61fead7e3100d60bb03fc897800))
* **design:** notched 20-part meter with per-person avatars, plus colour studies ([c8309ac](https://github.com/VoMinhKhoii/Kallo/commit/c8309ac9c92b6f792df2566cb23f19e5ca06772b))
* **design:** six seats, pin faces, pill notches, renamed whole-portion tab ([877273b](https://github.com/VoMinhKhoii/Kallo/commit/877273b21d45f3a4147093efbb2febefb42e221a))
* **design:** strip the sheet, adopt the app's real sheet header, add the tab morph ([6987544](https://github.com/VoMinhKhoii/Kallo/commit/69875442245bfee68c8e17cc78a6e5d1b26e86e3))
* **design:** the portion control as a battery, four readings plus states ([bcf45a2](https://github.com/VoMinhKhoii/Kallo/commit/bcf45a205a0e087b02d399a570896a305e7b9089))
* **design:** unit count and the four-friend case ([c190e22](https://github.com/VoMinhKhoii/Kallo/commit/c190e2282644c00d99b841f71477bc24065f0b8b))
* drop the design boards, keep the spec and the renders ([1190577](https://github.com/VoMinhKhoii/Kallo/commit/11905778dbbf3d249e1a0f2cf23e7c3e73648260))
* **mobile:** invert the burden of proof in the Cupertino rule ([bbf89bb](https://github.com/VoMinhKhoii/Kallo/commit/bbf89bb6ee74cbe56d40b74952f90770c6f9bf6b))
* **plan:** meal share redesign implementation plan ([85d1f0f](https://github.com/VoMinhKhoii/Kallo/commit/85d1f0f8c78eba645e599701ce278287868dd76f))
* **share:** record why a failed avatar &lt;img&gt; must be removed, not covered ([c88b9ac](https://github.com/VoMinhKhoii/Kallo/commit/c88b9ac6be1bd94a57d9169abe8d47b3d86ea09a))
* **social:** keep the reverted-widening note on inviteStillHeld ([3159c31](https://github.com/VoMinhKhoii/Kallo/commit/3159c31adec9a10a2b41cf270a1959eadbb7b156))
* **spec:** meal-share redesign and uneven splits ([0898b99](https://github.com/VoMinhKhoii/Kallo/commit/0898b99e25c9784883c2c861d6c664c984893fcc))

## [1.15.0](https://github.com/VoMinhKhoii/Kallo/compare/v1.14.0...v1.15.0) (2026-09-13)


### Features

* **analytics:** expose bounded raw meal text ([aeef79d](https://github.com/VoMinhKhoii/Kallo/commit/aeef79d7104e17cacd5cadc3909017ff13206551))
* **brand:** add the Koboyo surface-state illustration cast ([b9725fb](https://github.com/VoMinhKhoii/Kallo/commit/b9725fb944bcd660bed0305227677154ecc63e6c))
* **circle:** Threads-style feed and thread page, notifications open the post, menu and state fixes ([f130249](https://github.com/VoMinhKhoii/Kallo/commit/f1302496639faded85cbdc2b6588e95aacab4bcd))
* **dashboard:** one green ramp that stops at target, one colour past it ([cbfeca0](https://github.com/VoMinhKhoii/Kallo/commit/cbfeca05cb7d328650e6b4deecfc336730b9fc5a))
* **db:** add day_completion_marks for user-attested full days ([bf9bfa5](https://github.com/VoMinhKhoii/Kallo/commit/bf9bfa50b44346382af65636e7441d9a72a193de))
* expose bounded meal input to analytics trace ([153cd93](https://github.com/VoMinhKhoii/Kallo/commit/153cd93b5f9c835d123c6340455856fd4f0f6095))
* **logging:** a scanned product is a composer pick, and the meal keeps its name ([dd37ee1](https://github.com/VoMinhKhoii/Kallo/commit/dd37ee1d4cc4d4b42f5304194642cb35b511441f))
* **logging:** let a user attest an under-logged day ("Mình ăn đủ rồi") ([be99db5](https://github.com/VoMinhKhoii/Kallo/commit/be99db5a0327eaabee510c678eda0dbb0a5cbbc8))
* **logging:** let web users mark an under-logged day complete ([20c92ca](https://github.com/VoMinhKhoii/Kallo/commit/20c92caa6231f4e54c8037ca36b97c9c8a30ca59))
* **logging:** mark a day complete from the server side ([58c790d](https://github.com/VoMinhKhoii/Kallo/commit/58c790d42325c01bb34bb5e3a5f42d0276e72f07))
* **mobile:** a right swipe on an onboarding screen steps back ([64ea913](https://github.com/VoMinhKhoii/Kallo/commit/64ea913aefd18be19f9e41f2dc031988fe39b348))
* **mobile:** a share notification tap opens that post's thread ([5ca9da9](https://github.com/VoMinhKhoii/Kallo/commit/5ca9da9f4594bd14773f2bbc4b8ee598bf0a04b3))
* **mobile:** add "Mình ăn đủ rồi" to the under-logged notice ([7e31ecf](https://github.com/VoMinhKhoii/Kallo/commit/7e31ecfaced9ef000e5bd30ff52b87a91ed7c212))
* **mobile:** add KalloSurfaceState and the illustration assets ([0634263](https://github.com/VoMinhKhoii/Kallo/commit/0634263b9cf061feed9fd793bd16b717e2272687))
* **mobile:** Circle feed card and thread page read like Threads ([40e1cbe](https://github.com/VoMinhKhoii/Kallo/commit/40e1cbe3d9bcc770471b54110cc5080d6e887578))
* **mobile:** compose every empty and error surface from KalloSurfaceState ([6103e46](https://github.com/VoMinhKhoii/Kallo/commit/6103e463475a5bb2e7842e8d8a6d80b8faccc509))
* **mobile:** finish the sent-message long-press menu and add Edit ([3843ead](https://github.com/VoMinhKhoii/Kallo/commit/3843ead20c30a7ff501f47ae08f13987b114babf))
* **mobile:** micronutrients as a 2-column grid of cards ([66f6ac8](https://github.com/VoMinhKhoii/Kallo/commit/66f6ac8fc5b19440643bf70c9e99f146e3e0c25f))
* **mobile:** onboarding-first flow, animated bun guide, gold-yearly paywall ([983f294](https://github.com/VoMinhKhoii/Kallo/commit/983f2941578cb32a8581026561f950cdf09f5037))
* **mobile:** port the heatmap's range chooser so iPad shows a year ([2844bab](https://github.com/VoMinhKhoii/Kallo/commit/2844babeaa2be29a47c911045cef2e5e9f3480c8))
* **mobile:** put a sent message back in the composer with Edit ([9dae375](https://github.com/VoMinhKhoii/Kallo/commit/9dae37503fc516ce5ad0122dd1d1d5b0461f8b48))
* **mobile:** rebuild the paywall around a Free vs Pro comparison ([871d684](https://github.com/VoMinhKhoii/Kallo/commit/871d684a48dce4c1e3d15b569d5af29c8f63979f))
* **mobile:** stable-chrome step transitions, BMI goal default, email route, top sweep ([409774f](https://github.com/VoMinhKhoii/Kallo/commit/409774f3ea910292c74da8052ea25925c33596ce))
* **mobile:** start-screen dish scatter, step backdrop blobs, slimmer tests ([6932238](https://github.com/VoMinhKhoii/Kallo/commit/69322386d1e252748ba171fd75ca137cbb95edf7))
* **mobile:** tapping anywhere on a Circle post opens its thread ([89db7da](https://github.com/VoMinhKhoii/Kallo/commit/89db7dac463afff476c46de17e97c3c9256201d4))
* **mobile:** the back gesture starts anywhere on the page, not on a 20pt edge ([823d6cd](https://github.com/VoMinhKhoii/Kallo/commit/823d6cdffc265d8a79877f614350079c0fa93b5e))
* **mobile:** the message menu is the app's own, and the bubble stays put ([635cbbd](https://github.com/VoMinhKhoii/Kallo/commit/635cbbdd855f31b65cac150d445d63a7494f038b))
* **mobile:** the thread page fetches a post the feed cache does not hold ([e2984f4](https://github.com/VoMinhKhoii/Kallo/commit/e2984f48f97948b82b3b0ef4e8a35a6916ea8f3f))
* **notifications:** push carries the share it is about ([620740c](https://github.com/VoMinhKhoii/Kallo/commit/620740cfd706d38546f166b2b2b30b1ad8e5c918))
* **nutrition:** let an attested day override the partial-day gate ([1c41b26](https://github.com/VoMinhKhoii/Kallo/commit/1c41b2611713dfca5ffe96b57df579cb6e437ace))
* **nutrition:** NASEM fiber Adequate Intake for every profile ([7e3e4c5](https://github.com/VoMinhKhoii/Kallo/commit/7e3e4c579db0c5949a73eab303ef4c68707fd6bd))
* **push:** send to APNs directly and register the iOS device ([0986dbd](https://github.com/VoMinhKhoii/Kallo/commit/0986dbd19d482c659330d235a9938db4722c81f9))
* **states:** hand-drawn surface states on web and mobile ([4d2f79f](https://github.com/VoMinhKhoii/Kallo/commit/4d2f79f3331e84dc9068260ac6ed96c8b70f421f))
* **states:** ink action button and one-sentence copy on every surface state ([71a7045](https://github.com/VoMinhKhoii/Kallo/commit/71a70454aec9a039cc98ad16b42b98ae1da13d62))
* **web:** a post's own page at /circle/&lt;shareId&gt; ([e03578e](https://github.com/VoMinhKhoii/Kallo/commit/e03578e994218e3a200e0b4c5e7188c90c5fa688))
* **web:** add the shared SurfaceState component ([532c56d](https://github.com/VoMinhKhoii/Kallo/commit/532c56d07d307ece0bb01ba13af36a7a20b03107))
* **web:** compose every empty and error surface from SurfaceState ([c70a70a](https://github.com/VoMinhKhoii/Kallo/commit/c70a70a56987edad6c55f0e9e64e9b864c0fa66b))
* **web:** dogfood the surface states on the design-system page ([4ac9fe7](https://github.com/VoMinhKhoii/Kallo/commit/4ac9fe78c3d45c598dd80218f0f31b9a3652a88a))


### Bug Fixes

* **analytics:** restore trace reader grants ([de05b5b](https://github.com/VoMinhKhoii/Kallo/commit/de05b5b0255716a209f48f53ec3f2756e1936b1f))
* **analytics:** restore trace reader grants ([7ccb289](https://github.com/VoMinhKhoii/Kallo/commit/7ccb28934f7837b6765b362a91d245f040dbfff5))
* **dashboard:** drop the duplicated window label, restyle the attest button ([92688c2](https://github.com/VoMinhKhoii/Kallo/commit/92688c208133182502a392dd2b74ee328c357110))
* **dashboard:** make the heatmap key describe the grid, and pin it with goldens ([51a2ba5](https://github.com/VoMinhKhoii/Kallo/commit/51a2ba5e72c27ecf73cf926c6bd6267e2bdcae84))
* **dashboard:** make the heatmap legend describe the grid it sits under ([bc13198](https://github.com/VoMinhKhoii/Kallo/commit/bc13198ca61ac76be8c0246fd732d469c772bc8d))
* honour an attested day on every surface that reads the gate ([727b100](https://github.com/VoMinhKhoii/Kallo/commit/727b10081d9e8d2c4b7f472ed33575a78dac7b48))
* **i18n:** the Instant mode reads "Tính ngay" in Vietnamese ([fed5ea9](https://github.com/VoMinhKhoii/Kallo/commit/fed5ea9e5b48724296982c6540b79823890c6eed))
* **ios:** drive aps-environment from a per-configuration build setting ([ed75851](https://github.com/VoMinhKhoii/Kallo/commit/ed75851cb02abb93d94efde95a74b7b4b015b08d))
* **logging:** picks keep their order and their hygiene, and a stale scan is refused up front ([1dcb4ee](https://github.com/VoMinhKhoii/Kallo/commit/1dcb4ee9ae4f865217fe6a64ac8f4b620f7b92fd))
* **logging:** the composer's picks — keyboard, order, scanned products, and a calm feed ([9bde362](https://github.com/VoMinhKhoii/Kallo/commit/9bde362d5a937d3b4a78298558df3fff9385da13))
* **mobile,web:** brand-sweep tab bar "+", 7d nutrition default, closable paywall, Google grant reuse ([fe32767](https://github.com/VoMinhKhoii/Kallo/commit/fe32767be47dabc5ba51246048d8a43fb6f0e471))
* **mobile,web:** guard brand names from capitalisation; web heart in web's red ([786a61e](https://github.com/VoMinhKhoii/Kallo/commit/786a61ea798574e91f110d1f60abb3a0a7dd0677))
* **mobile,web:** recent meals order, Circle thread page, dialog surface, nutrient grid ([024af82](https://github.com/VoMinhKhoii/Kallo/commit/024af825f59b2fce356b2b2d3e7acbb301f77a46))
* **mobile,web:** recent-meals order, Circle thread page, dialog surface ([870996f](https://github.com/VoMinhKhoii/Kallo/commit/870996ff8ac50dbf79046827b558dea2ca5e6507))
* **mobile:** a build exception no longer bricks the app into a grey rectangle ([e6eb325](https://github.com/VoMinhKhoii/Kallo/commit/e6eb325185083df4b8b5989b35a8cb0fd4b49fbe))
* **mobile:** a disabled glyph inside a post absorbs its tap ([ab78c1e](https://github.com/VoMinhKhoii/Kallo/commit/ab78c1ea371c25d5f455547e471515ed710040ec))
* **mobile:** a scanned pick never splits, drops, or outlives another pick ([b967562](https://github.com/VoMinhKhoii/Kallo/commit/b96756203763128d245050294b28450347d32512))
* **mobile:** act on CodeRabbit's review of [#353](https://github.com/VoMinhKhoii/Kallo/issues/353) ([38cf2d5](https://github.com/VoMinhKhoii/Kallo/commit/38cf2d53d33304b5069918ca4b0b5cc581141523))
* **mobile:** app-wide swipe-back, Circle polish, onboarding back-stack, and a Free vs Pro paywall ([70a7630](https://github.com/VoMinhKhoii/Kallo/commit/70a76304ca6abcb9feffa42577f53a1d420e17bc))
* **mobile:** audience the iOS Google token to the iOS client, not the Web one ([a56e086](https://github.com/VoMinhKhoii/Kallo/commit/a56e0863b77cff8b4689fe2e78e3c7a40922b3d1))
* **mobile:** Circle action row presses with a wash, not a ripple ([4d583da](https://github.com/VoMinhKhoii/Kallo/commit/4d583dae5e842349a21af42b1353364a9f5a79c3))
* **mobile:** closing the scan sheet is not a request to log or scroll ([c6ca19b](https://github.com/VoMinhKhoii/Kallo/commit/c6ca19b7166eb35ddbcb1b091fd90eeae4f89a6f))
* **mobile:** device-pass fixes — paywall, bubble tail, back-gesture timing, and a reportable error screen ([afe67e8](https://github.com/VoMinhKhoii/Kallo/commit/afe67e84457340a2e8884f3e20b1d402abcc5f2e))
* **mobile:** device-pass fixes for the paywall, the bubble tail and the back gesture ([1275402](https://github.com/VoMinhKhoii/Kallo/commit/12754025b80387e185fa4db28ed8a4b166ca1726))
* **mobile:** empty and failed states sit in the middle of their region ([b6d05d5](https://github.com/VoMinhKhoii/Kallo/commit/b6d05d5efd43b207803b6e473e28bb7feceb911f))
* **mobile:** even out the Circle action row and restore the thread's cast ([b9421b3](https://github.com/VoMinhKhoii/Kallo/commit/b9421b3f106e224c6466fde188902ae3da1cd5d4))
* **mobile:** every macro-bar segment is its own pill ([203908f](https://github.com/VoMinhKhoii/Kallo/commit/203908f8f8c5c2fe4521f38257e772fb8f5d6884))
* **mobile:** KalloPressable shrink-wraps, so the post action row is one row ([bc9ffdb](https://github.com/VoMinhKhoii/Kallo/commit/bc9ffdb2654a0c6f6986c1f90366e0b4127c3856))
* **mobile:** keep the alert action washed for the whole hold, fire on release ([5d87c85](https://github.com/VoMinhKhoii/Kallo/commit/5d87c85c28154644f203ad1c5ac957b0773f15da))
* **mobile:** lift the message bubble as itself in the long-press menu ([168667e](https://github.com/VoMinhKhoii/Kallo/commit/168667e0b2645f299c3805ec6cca164bb8e5e2d9))
* **mobile:** make a production build's grey screen reportable ([410d8b6](https://github.com/VoMinhKhoii/Kallo/commit/410d8b62551438f19a76eda21e28f5028df3d263))
* **mobile:** make the long-press menu render as a finished iOS menu ([89afe2e](https://github.com/VoMinhKhoii/Kallo/commit/89afe2e67e46188903195d632caf2079d831257c))
* **mobile:** nutrient grid — let the figure yield, say "met" twice ([f6ffd68](https://github.com/VoMinhKhoii/Kallo/commit/f6ffd68c130f60d96264074e56cd37db6c8970d5))
* **mobile:** nutrient grid figure flush right, check glyph dropped ([c799ef9](https://github.com/VoMinhKhoii/Kallo/commit/c799ef95cba4f438e08937a5089a95b260fffe6e))
* **mobile:** order the seed and the push when opening over the shell ([d99d27d](https://github.com/VoMinhKhoii/Kallo/commit/d99d27de7e17c07f8d5361430e198eeb02b63756))
* **mobile:** refill the composer with the message as it was sent ([fcbc772](https://github.com/VoMinhKhoii/Kallo/commit/fcbc77215fe98362902ac8c4d1e2471fb6af76e4))
* **mobile:** review follow-ups for the surface states ([b6ca094](https://github.com/VoMinhKhoii/Kallo/commit/b6ca0946b8827fdfe819d826e29da37913ecb438))
* **mobile:** say what the thread page will not show ([d8e933e](https://github.com/VoMinhKhoii/Kallo/commit/d8e933e9bab33ed7c3640effeed35cb4e8f1fbcc))
* **mobile:** the `/` picker keeps the keyboard, and fits under it ([7e340a9](https://github.com/VoMinhKhoii/Kallo/commit/7e340a9f45ef4fede759e07958b452a08701db88))
* **mobile:** the anchored menu stays above the keyboard and on screen ([e2afaff](https://github.com/VoMinhKhoii/Kallo/commit/e2afaff921ae13be069a110a4cf67d73ad3d8320))
* **mobile:** the announced post node opens the thread, and a scroll ends the wash ([aac12dd](https://github.com/VoMinhKhoii/Kallo/commit/aac12dd33b2b0d79ee5bb1d679ff21ecef0d2fdb))
* **mobile:** the card is fed before the picker, and a pick stays where it sat ([4de1ccd](https://github.com/VoMinhKhoii/Kallo/commit/4de1ccd674fd413efd4f4b0951c3025b2e071e8f))
* **mobile:** the feed stops chasing its own tail ([a643f63](https://github.com/VoMinhKhoii/Kallo/commit/a643f638cab98717ca29b60c502d2cbdb7c4de86))
* **mobile:** the field yields under a bounded dock, and the pin lets go on time ([379534d](https://github.com/VoMinhKhoii/Kallo/commit/379534d0eb30a827af32c0fe618822633d9e3567))
* **mobile:** the pre-auth flow keeps a back stack ([d3afb19](https://github.com/VoMinhKhoii/Kallo/commit/d3afb199f9764d1333926ac52f67669de7b7404f))
* **mobile:** thread page — docked composer, measured reserve, reply scope ([e4380c1](https://github.com/VoMinhKhoii/Kallo/commit/e4380c1f1d0db348c9b8e13d62684d00edd8a2ea))
* **push:** address review — serialize sign-out, iOS-only dispatch, key and token validation ([ad24758](https://github.com/VoMinhKhoii/Kallo/commit/ad2475897cc6bd59a93c853f4578c5711a2d27e2))
* **push:** keep the accepted token when its DELETE fails so sign-out can retry ([61f74a7](https://github.com/VoMinhKhoii/Kallo/commit/61f74a728df9761ec92fa44720483da2cff05b17))
* **push:** re-sign the provider token after a 403 rejection; one flat tap payload ([1ad8b08](https://github.com/VoMinhKhoii/Kallo/commit/1ad8b0801ff81f2739f48ae096a1c3ad6dec418a))
* **push:** serialize token registrations so sign-out releases the right row ([880d15b](https://github.com/VoMinhKhoii/Kallo/commit/880d15bc490ef4d58ef2f5174fac7e3a6f1d49df))
* reconcile production analytics migrations ([e44479b](https://github.com/VoMinhKhoii/Kallo/commit/e44479ba4c8ff4cb897a62bf67629405c32714aa))
* reconcile production analytics migrations ([0e1ddbd](https://github.com/VoMinhKhoii/Kallo/commit/0e1ddbdc8f42158ffb6df42f5d327df8114ed000))
* **social:** the single-share read goes through the one visibility gate ([bbb2de4](https://github.com/VoMinhKhoii/Kallo/commit/bbb2de48a8f0f1752bb86fb34934f057a2598064))
* **web:** Circle card reads like the post — kcal under the bar, replies on their page ([3b7fa81](https://github.com/VoMinhKhoii/Kallo/commit/3b7fa810e6e2eb4e656583ecab6bf743ca3925bf))
* **web:** review follow-ups for the surface states ([6bafc9b](https://github.com/VoMinhKhoii/Kallo/commit/6bafc9b9e20c648fba56d87957e3593053f35217))
* **web:** route every unknown locale path to the branded 404 ([fa03a58](https://github.com/VoMinhKhoii/Kallo/commit/fa03a585cd0436d4f3d7578836c219b5c6c2392a))


### Refactor

* **dashboard:** share the cell RECIPE, not just its colours ([bc61ba5](https://github.com/VoMinhKhoii/Kallo/commit/bc61ba5e89020d3dfb1ea4b3732d3b415451eccc))
* **dashboard:** type the heatmap tier, split the ramp, drop the policy out of the widget ([0b7aa8e](https://github.com/VoMinhKhoii/Kallo/commit/0b7aa8eb3d6dbd8b8dddbfea866edd5a599e0208))
* **logging:** the pick path says what it does, without shims ([2fb9e42](https://github.com/VoMinhKhoii/Kallo/commit/2fb9e42dbb52cf4be8cc1623435238c86455ea59))
* **mobile,web:** simplify the thread page, dock, and token plumbing ([2dde989](https://github.com/VoMinhKhoii/Kallo/commit/2dde989629ee7153e99449b659bd97d131f551ff))
* **mobile:** act on the structural review of this branch ([789e5e6](https://github.com/VoMinhKhoii/Kallo/commit/789e5e689a81898aa01ff0def06c70a47911ddb3))
* **mobile:** Circle cleanups from the review pass ([03b7449](https://github.com/VoMinhKhoii/Kallo/commit/03b744965c59345e838b957e22a08c2e51474b26))
* **mobile:** one definition of "met"; delete the dead status buckets ([b2c532c](https://github.com/VoMinhKhoii/Kallo/commit/b2c532c889505f6f39b3bd45530f12bf3a6c45ae))
* **mobile:** one KalloPressable behind the alert row and the feed action ([779da13](https://github.com/VoMinhKhoii/Kallo/commit/779da13b178d57b8885c0e81101d97bd4ccd913d))
* **mobile:** one MeasuredHeight for both self-measuring docks ([987a399](https://github.com/VoMinhKhoii/Kallo/commit/987a39948efbb78d97e1a81e7d20a733233dad6f))
* **mobile:** sealed thread view, thread states seam, splash out of router ([533cf8b](https://github.com/VoMinhKhoii/Kallo/commit/533cf8bac65313d65d19918953e3aab0b62252b6))
* **mobile:** shared widget tidy from the quality review ([c7ad578](https://github.com/VoMinhKhoii/Kallo/commit/c7ad578780a71c393b61ff9c2813b2ca9662e02e))
* **mobile:** the feed composes a post's navigation, one glyph state ([b0fd308](https://github.com/VoMinhKhoii/Kallo/commit/b0fd308ef24ca9ed76e65e2d2419965c12e7803b))
* **mobile:** the logging feature stops carrying state as loose scalars ([d586267](https://github.com/VoMinhKhoii/Kallo/commit/d58626760ef223b0c519a24ec63ab400b61b290a))
* **mobile:** the nutrition page picks its layout from the async state ([90e62c5](https://github.com/VoMinhKhoii/Kallo/commit/90e62c5f699a73f8aa5c5e2de305f9f28af8487d))
* **mobile:** thread page states are a sealed subtype, one share lookup ([0de9a6d](https://github.com/VoMinhKhoii/Kallo/commit/0de9a6de88e6af4506711e8f108f429aac0e64cb))
* **web:** Circle hrefs from one helper, thread-only replies under thread/ ([c1a8925](https://github.com/VoMinhKhoii/Kallo/commit/c1a89254e96de099886c040c166a8c742a380455))
* **web:** one-statement share read, seeded thread page, honest fiber bands ([f912ae6](https://github.com/VoMinhKhoii/Kallo/commit/f912ae60596e11cde471b04997ac6e812fe2e2cd))
* **web:** reading-tier ink through the token; un-couple the row test ([1da1910](https://github.com/VoMinhKhoii/Kallo/commit/1da191006dfdc238e447358adb646a17337d8924))


### Documentation

* bring the mobile docs in step with the swipe, the "+" and the closed store ([66e215a](https://github.com/VoMinhKhoii/Kallo/commit/66e215aeb339730efb08076e0e06bbdadbffcd95))
* list APNS_KEY_P8 in the Cloud Run secret-backed env inventory. ([880d15b](https://github.com/VoMinhKhoii/Kallo/commit/880d15bc490ef4d58ef2f5174fac7e3a6f1d49df))
* **mobile:** make "Cupertino wherever it exists" a design-system rule ([d13aade](https://github.com/VoMinhKhoii/Kallo/commit/d13aade406aed9066874a702a5851a22c3b5c3ec))
* record day_completion_marks and close heatmap follow-up 7 ([29922f7](https://github.com/VoMinhKhoii/Kallo/commit/29922f7ef06e6e23e1aefe37d5e161b156004641))
* sanction the Koboyo surface-state illustrations ([26d8f26](https://github.com/VoMinhKhoii/Kallo/commit/26d8f2694e2eae37ff8f189e26041fb26990f4fd))

## [1.14.0](https://github.com/VoMinhKhoii/Kallo/compare/v1.13.0...v1.14.0) (2026-09-04)


### Features

* **mobile:** cheat-meal intensity row and composer mode pill ([ef9564c](https://github.com/VoMinhKhoii/Kallo/commit/ef9564c66b168a73eae0af1252406f012b3a543b))
* **mobile:** feedback page follows the settings sub-page design; drop restating subheadings ([5c40459](https://github.com/VoMinhKhoii/Kallo/commit/5c40459ae4da13a295f4646c7f72c44dcc90c27b))
* **mobile:** heavier active tab glyph, nav hides on scroll, header avatar renders and caches ([aacd09e](https://github.com/VoMinhKhoii/Kallo/commit/aacd09eb055b2861bf2f67959e74abf952ef06c6))
* **mobile:** home date strip pages back through earlier weeks ([2084120](https://github.com/VoMinhKhoii/Kallo/commit/2084120c85b7a46966d4694436402b7bcfdc67c4))
* **mobile:** iOS-native baseline — tokens, shared components, pill nav shell ([ddf7fdb](https://github.com/VoMinhKhoii/Kallo/commit/ddf7fdb2fdf50cda26bd911155833b878c21f4b2))
* **mobile:** iOS-native design pass — canvas, buttons, pill nav, all screens ([bc5459a](https://github.com/VoMinhKhoii/Kallo/commit/bc5459a9929ac67cbab6435ca95f6efd7b5192d9))
* **mobile:** iOS-native design pass — Threads type ramp, brand wordmark, QA + audit fixes ([335695f](https://github.com/VoMinhKhoii/Kallo/commit/335695f180a14938938208fcef86ce587e6a63a9))
* **mobile:** iOS-native pass — all bottom sheets ([12c8e70](https://github.com/VoMinhKhoii/Kallo/commit/12c8e7030badeab0e5868411ce8f5366f4cf925b))
* **mobile:** iOS-native pass — Circle feed and the auth screens ([561a7f6](https://github.com/VoMinhKhoii/Kallo/commit/561a7f65612c00359c78dc71fb36b525f42f4700))
* **mobile:** iOS-native pass — logging feed + nutrition ([3ae03c7](https://github.com/VoMinhKhoii/Kallo/commit/3ae03c71d1a4c0f61aee17b10accf8b6a8653c0f))
* **mobile:** lighten the canvas to #F8F7F4 ([5224f73](https://github.com/VoMinhKhoii/Kallo/commit/5224f73e3e170e971666a7d23e7812976b3198a0))
* **mobile:** metric-compensated type ramp for Be Vietnam Pro ([0c2e55a](https://github.com/VoMinhKhoii/Kallo/commit/0c2e55ae05624cdd5fe262a3834122856671d73c))
* **mobile:** native confirm dialog with explicit verbs, swipe-through sheet pages, centred attribution ([055b71e](https://github.com/VoMinhKhoii/Kallo/commit/055b71eb59bc7c21845f6893fa0d77e71c59399c))
* **mobile:** post-fan-out sweep — gauge over-cap, umber retirement, flake fix ([a9b4f5e](https://github.com/VoMinhKhoii/Kallo/commit/a9b4f5eed66254a8f69f30a3d50aa401ad06adfb))
* **mobile:** restyle the dashboard to the iOS-native pass ([8b10507](https://github.com/VoMinhKhoii/Kallo/commit/8b10507f6cdfa662e3e2dbf4116ffcec5aa7cd69))
* **mobile:** Settings on the iOS-native grouped-card system ([93e2423](https://github.com/VoMinhKhoii/Kallo/commit/93e24231fc246534c7ac8695547197d5dfd6423b))
* **mobile:** step Log dial readouts down one tier ([44add4a](https://github.com/VoMinhKhoii/Kallo/commit/44add4abca8149da4b7e9ca42d690af73213327d))
* **mobile:** Threads-scale type ramp — body 17, meta 15 ([12b8f9b](https://github.com/VoMinhKhoii/Kallo/commit/12b8f9be7a095834aa96c13a472d6b7677b68f57))
* **rate-limit:** one-statement Postgres limiter engine, reapers, CF-only IP source ([b4969aa](https://github.com/VoMinhKhoii/Kallo/commit/b4969aafaeeeb0fc8380f433fc2d9299b526b5b3))
* **rate-limit:** one-statement Postgres limiter engine, reapers, CF-only IP source ([5ecb43e](https://github.com/VoMinhKhoii/Kallo/commit/5ecb43e2bcc6586adbf5e74c5fd939e5266656c4))
* **security:** guard the authenticated abuse surfaces and add the route-inventory gate ([32a9625](https://github.com/VoMinhKhoii/Kallo/commit/32a96254612a42205dc604247cd1f3c9003c83ce))
* **security:** guard the authenticated abuse surfaces and add the route-inventory gate ([2f5fc82](https://github.com/VoMinhKhoii/Kallo/commit/2f5fc825884a1ef182c09a38b1d5c2831ab2e1dc))
* **security:** harden the anonymous auth surface — proxy limits, bounded bodies, origin-lock fail-closed, healthz, headers ([6f0e5cb](https://github.com/VoMinhKhoii/Kallo/commit/6f0e5cb0ec11cea24e5592ca6f940d235a185375))
* **security:** harden the anonymous auth surface — proxy limits, bounded bodies, origin-lock, headers ([e44302f](https://github.com/VoMinhKhoii/Kallo/commit/e44302fb65d2e55561338ebc1d355cfcc0263513))


### Bug Fixes

* **gauge:** draw the dial's fill at small values instead of dropping it ([7d8b06d](https://github.com/VoMinhKhoii/Kallo/commit/7d8b06dd4048c209bdaba89ad84770f9d119d075))
* **logging:** give the save pill room to clear the meal card ([f576fd1](https://github.com/VoMinhKhoii/Kallo/commit/f576fd1afeb803ac36405a98adfbbe07defcc501))
* **mobile:** address review — shrink oversized label stills, camera lifecycle, DST-safe paging, structure ([57f22fc](https://github.com/VoMinhKhoii/Kallo/commit/57f22fc804c6098735a59d426c4925f5b5be5aa3))
* **mobile:** async lifecycle guards, stale-date completion, idempotent log entry ([60cc1b2](https://github.com/VoMinhKhoii/Kallo/commit/60cc1b24f8575b0eb61eae066c54a43e115788b1))
* **mobile:** brand wordmark, unified sheet X, tick-only selection, intensity subpage ([4517108](https://github.com/VoMinhKhoii/Kallo/commit/4517108fcfe2e442323262b610823d66cc7364ae))
* **mobile:** clean up shrunk label stills, treat restricted camera as unavailable, serialize camera reopen ([47c429f](https://github.com/VoMinhKhoii/Kallo/commit/47c429f181bd36dcd81d0c94965d4e33647225b3))
* **mobile:** hold 3-digit macro figures inside their columns ([89c2b5b](https://github.com/VoMinhKhoii/Kallo/commit/89c2b5b8d59510ba385422e56eb2adf8b84b2bc2))
* **mobile:** iOS alert anatomy for confirms; logging composer rides the keyboard ([eb419ba](https://github.com/VoMinhKhoii/Kallo/commit/eb419babf7306a987d59281f14e5687ddb829851))
* **mobile:** iOS alert anatomy, composer rides the keyboard, unified segmented switch ([8222818](https://github.com/VoMinhKhoii/Kallo/commit/82228185ffe32353135263f5524c13c346a372ab))
* **mobile:** iOS polish batch — keyboard, scanner, dialogs, dashboard, nav ([fb82607](https://github.com/VoMinhKhoii/Kallo/commit/fb8260733916da11940c1c78ddccfa0f2a11bbeb))
* **mobile:** keep the keyboard inset out of the empty-feed easing ([196b66a](https://github.com/VoMinhKhoii/Kallo/commit/196b66a44dc637383cb7c3d936b51400888f8667))
* **mobile:** quick-log sheet rides the iOS keyboard, sends cleanly, offers scan ([ee81176](https://github.com/VoMinhKhoii/Kallo/commit/ee81176481bbbb6bce463d76a48568b7cb3be3da))
* **mobile:** reset sticky Log UI state when the signed-in user changes ([0e40016](https://github.com/VoMinhKhoii/Kallo/commit/0e4001667c8394fec4ca1368b5718b69fc8ea064))
* **mobile:** restore date-chip design and tighten meal-card expand timing ([e7ea793](https://github.com/VoMinhKhoii/Kallo/commit/e7ea793e4debc6122abda52691c3654adc92b5fb))
* **mobile:** restore dial typography and spacing, left weight axis, Kallo wordmark ([c821eac](https://github.com/VoMinhKhoii/Kallo/commit/c821eac2db1e34cd0848b154765981fa7e92d06a))
* **mobile:** restore shell layout and Log/weight behavior after native-pass regressions ([0fd3e44](https://github.com/VoMinhKhoii/Kallo/commit/0fd3e4458cc3aba1ed9761f978c2437d1dc7624e))
* **mobile:** scanner opens at 1x, stops re-searching a miss, shares the error card; live label camera ([db7edd7](https://github.com/VoMinhKhoii/Kallo/commit/db7edd75aef97e3d43201d18aa589712031260e1))
* **mobile:** sheet layering, weight-sheet error path, popover Material + QA polish ([24eb201](https://github.com/VoMinhKhoii/Kallo/commit/24eb201c648ad83821345452df9bf3e99150e80b))
* **mobile:** steady composer focus ring on dismiss; one segmented switch with iOS-style thumb motion ([ec32039](https://github.com/VoMinhKhoii/Kallo/commit/ec320398df1c815f98a156acc23c4bfb21de54af))
* **mobile:** tab-preserving log entry, measured nav inset, draft-not-controller, dirty-flag totals ([34cd2c7](https://github.com/VoMinhKhoii/Kallo/commit/34cd2c733c040a6f7d035c1c5996df29c8a8036a))
* **mobile:** weight log no longer skeletons the home page; single-point chart and heatmap month row fit ([d44abcc](https://github.com/VoMinhKhoii/Kallo/commit/d44abcccf12258ff0e31f0a8fcacf4b92deb96f6))
* **pipeline:** keep each repeated dish's Call-2 estimate ([310b28b](https://github.com/VoMinhKhoii/Kallo/commit/310b28bb54ef70a742b80c7678bdeaa693af04d1))
* **rate-limit:** guard query cancel; probe the anon grant boundary without tripping supautils ([38a4196](https://github.com/VoMinhKhoii/Kallo/commit/38a41962bfb298a2dc09057f373147091f2b25fc))
* **security:** close CodeRabbit findings on the auth surface ([6a8889e](https://github.com/VoMinhKhoii/Kallo/commit/6a8889ea07b7af95332a0e6bf14c174d1c75cdf7))


### Performance

* **rate-limit:** batch the events reaper and index its retention predicate ([88b451d](https://github.com/VoMinhKhoii/Kallo/commit/88b451de02c8b29777289894f1516afd08406235))


### Documentation

* **mobile:** native-component audit, dialog and header docs ([2edac34](https://github.com/VoMinhKhoii/Kallo/commit/2edac34951016a3462a6b04b723d4a2b53f85fec))
* record the audit's deferred structural follow-ups (DEV-121) ([58e76a6](https://github.com/VoMinhKhoii/Kallo/commit/58e76a64d580da93db82ae3e654d76ca6874f3a9))

## [1.13.0](https://github.com/VoMinhKhoii/Kallo/compare/v1.12.0...v1.13.0) (2026-08-30)


### Features

* **activity:** Threads-style activity page, nav entries and unread badges ([43a4515](https://github.com/VoMinhKhoii/Kallo/commit/43a4515fc104882e23db37d618e2f6fe3aaea17d))
* **api:** harden agent-facing contracts ([eb0c262](https://github.com/VoMinhKhoii/Kallo/commit/eb0c2623eb455b758491f1fcef2db04e761978f1))
* **billing:** premium-tier gating across web and mobile ([487941f](https://github.com/VoMinhKhoii/Kallo/commit/487941f45c6b2e80ec55ba0119ad1b5bc746e040))
* **billing:** re-enable copy/split under an initiator-pays gate ([f520488](https://github.com/VoMinhKhoii/Kallo/commit/f520488b401694bebe50b6388204d50968a6d9ba))
* **gauge:** size the day's marks from the room they get ([c5cd091](https://github.com/VoMinhKhoii/Kallo/commit/c5cd091e95928cb476208975aa83d586999c495b))
* **gauge:** size the day's marks from the room they get ([9737705](https://github.com/VoMinhKhoii/Kallo/commit/973770598ad556a803299dac765f844f3fa01b4e))
* **logging:** staged-meal discard, message copy, and dialog/perf fixes ([d2196a7](https://github.com/VoMinhKhoii/Kallo/commit/d2196a785cefe5087beff78e7fb8d883e9b7dc54))
* **mobile:** let a staged meal be discarded; fix the composer's tail ([d7432e8](https://github.com/VoMinhKhoii/Kallo/commit/d7432e8e8d37a61b463e4009cad1bb8aa2ff9eaf))
* **mobile:** press and hold a sent message to copy it ([1540576](https://github.com/VoMinhKhoii/Kallo/commit/154057681519cf11b905ce9e761fe2de86eae8d6))
* **notifications:** schema, aggregation write path, producers, API and hooks ([7777fb4](https://github.com/VoMinhKhoii/Kallo/commit/7777fb4e2ef2206ecaa96e998e9efec18986bf8f))
* **nutrition:** explain the complete-day rule on the day summary card ([b383ff0](https://github.com/VoMinhKhoii/Kallo/commit/b383ff0f325bd8ed8626e7c40f3ad22e5ace20a8))
* **nutrition:** port the gauge dial to the remaining surfaces ([483908d](https://github.com/VoMinhKhoii/Kallo/commit/483908d5b875dc39fe719d6e71418ce2d8a99b00))
* **nutrition:** require 85% of the calorie target for a fully logged day ([f4fec7e](https://github.com/VoMinhKhoii/Kallo/commit/f4fec7e832af1d61caf5ee667642cbc2b09052e8))
* **nutrition:** require 85% of the calorie target for a fully logged day ([b8008df](https://github.com/VoMinhKhoii/Kallo/commit/b8008df2b2bb07eb6ffc3e31155139fe737f2d7f))
* **prompts:** deep composed-dish decomposition examples (vi + global) ([091ca8e](https://github.com/VoMinhKhoii/Kallo/commit/091ca8ea65aef5119a929ca4e3e18d00c4d91d63))
* **prompts:** locale-block prompt split (vi/global) + locale-aware eval harness ([68bb65d](https://github.com/VoMinhKhoii/Kallo/commit/68bb65db78137437007f62d1b3b0e109b530b6b8))
* **prompts:** split V2 prompts into base + vi/global locale blocks ([a25b84d](https://github.com/VoMinhKhoii/Kallo/commit/a25b84ded5182ca363773a165e65037ddb05827b))
* **prompts:** teach ingredient-level decomposition with deep composed-dish examples ([b36e8a7](https://github.com/VoMinhKhoii/Kallo/commit/b36e8a73c2f40832d4f6a8c76517ea52c8d071bb))
* **push:** FCM pipeline, device token API and producer fan-out ([3e1655a](https://github.com/VoMinhKhoii/Kallo/commit/3e1655aef4ba4f032ebd3bc20ac9f5c1ceda05bc))
* **seo:** make kallo.fit legible to AI agents ([1a23669](https://github.com/VoMinhKhoii/Kallo/commit/1a236692aba210860acf4705dcd7b32eab9fde60))
* **seo:** make kallo.fit legible to AI agents ([48bd241](https://github.com/VoMinhKhoii/Kallo/commit/48bd241ec223ce84cdbb5e9f813038ea3a0745e2))


### Bug Fixes

* address Codex adversarial review findings on the stack ([cd37bb1](https://github.com/VoMinhKhoii/Kallo/commit/cd37bb1a48084c14080f5cd975fe9d5521b2130e))
* **auth:** return JSON from email hook ([2e9f71b](https://github.com/VoMinhKhoii/Kallo/commit/2e9f71b063402da81c5bd3fe0802168bd815af7a))
* **auth:** return JSON from email hook ([e846faa](https://github.com/VoMinhKhoii/Kallo/commit/e846faa7a50e901482fb407ddedd0dc7692a7ad1))
* **billing:** keep the OG card readable and invalidate on trial expiry ([63c963a](https://github.com/VoMinhKhoii/Kallo/commit/63c963a8a68d5aed49cb4ad2c044d15e33125efe))
* **chat:** re-verify sender membership under the group lock before sending ([59af09c](https://github.com/VoMinhKhoii/Kallo/commit/59af09ccb2b4ad2f71b7c7db43ba17f4f285b44b))
* **dashboard:** give the Today card its own height budget ([d487a3d](https://github.com/VoMinhKhoii/Kallo/commit/d487a3d93d4884c616dd1a326755e3efee8eae26))
* **dashboard:** give the Today card its own height budget ([8494969](https://github.com/VoMinhKhoii/Kallo/commit/84949695b65e5c5d8420d670d326479f3b27befb))
* **db:** audit remediations — reap grants, retention cron, meals check ([ed2b8a9](https://github.com/VoMinhKhoii/Kallo/commit/ed2b8a93fd1b0ba9d489088d3b6673c32884c693))
* **db:** harden audit migrations per adversarial review ([cfc3812](https://github.com/VoMinhKhoii/Kallo/commit/cfc38129b54348f2b9cc449a8cfb67227593432c))
* **db:** make audit migrations standalone-valid on main ([1d11531](https://github.com/VoMinhKhoii/Kallo/commit/1d115316b9814edc7b2acb181de95fbb24b8094e))
* **db:** move the data-plane migration past main's newest timestamp ([a7532bb](https://github.com/VoMinhKhoii/Kallo/commit/a7532bb62d12ce26448f804c95e73ea6979ca1c8))
* **db:** override global PUBLIC EXECUTE default for future functions ([5a6381d](https://github.com/VoMinhKhoii/Kallo/commit/5a6381d290e3fbc462768d70041a84dfb0a26138))
* **db:** prod audit remediations — reap grants, retention cron, meals check ([90b480e](https://github.com/VoMinhKhoii/Kallo/commit/90b480e51e97c3ade2b49914680a5c4be873477f))
* **db:** prod audit remediations — reap grants, retention cron, meals check ([ff37ecb](https://github.com/VoMinhKhoii/Kallo/commit/ff37ecbc67fda490056829f62e352443b842b8ef))
* **db:** rename cron loop variable shadowing cron.job ([18d761b](https://github.com/VoMinhKhoii/Kallo/commit/18d761baba8858c09dab08dfd4959a3f43d0d1d3))
* **eval,matching:** vessel check tolerates deep decomposition; tôm sú/thẻ aliases ([0835574](https://github.com/VoMinhKhoii/Kallo/commit/0835574d9554a46476d7eca8267604a2ee219103))
* **eval:** derive per-fixture user context from locale tags ([17ab7ee](https://github.com/VoMinhKhoii/Kallo/commit/17ab7eeafd06e5d9321c6d0c70d779186a4d493b))
* **gauge:** let the logging dial say what the dashboard dial says ([9f660dc](https://github.com/VoMinhKhoii/Kallo/commit/9f660dcba8f513ecf5a2019c896183fc24964505))
* **gauge:** pick the dial's wording by fit, not by radius ([b96a502](https://github.com/VoMinhKhoii/Kallo/commit/b96a5022fd39dd56ffbfefe4da55b8c20cd13661))
* **gauge:** pick the dial's wording by fit, not by radius ([f65d9f4](https://github.com/VoMinhKhoii/Kallo/commit/f65d9f404f416dd01b8b0b5aab2beacc3fa3c933))
* **logging:** stop the feed collapsing to zero width ([50e33c8](https://github.com/VoMinhKhoii/Kallo/commit/50e33c80e540d96d4c6f8469df71379ca06e74c4))
* **matching:** alias 'carne asada' to the broiled flank-steak row ([06494c7](https://github.com/VoMinhKhoii/Kallo/commit/06494c7ebeb2eb7b13f35dd9abf43499de09641b))
* **matching:** alias 'carne asada' to the broiled flank-steak row ([172d409](https://github.com/VoMinhKhoii/Kallo/commit/172d409dcb817e054c2f5b1b5522ef13e56e4d77))
* **matching:** break similarity-saturation ties and show Call 2 the English row name ([5dfd1ee](https://github.com/VoMinhKhoii/Kallo/commit/5dfd1eed1976886aca5b163ca20c6b4a56837f61))
* **matching:** similarity-saturation tie-break + English row names for Call 2 ([1bb5530](https://github.com/VoMinhKhoii/Kallo/commit/1bb55301f3c3d4fd5d3a75863774845e6c583cb7))
* **mobile-settings:** tighten the settings index and fix four defects ([693562c](https://github.com/VoMinhKhoii/Kallo/commit/693562cc9eaa0e0e74320b435ea7649cb56af55b))
* **mobile:** define common.remove, which nothing did ([e4e4e7c](https://github.com/VoMinhKhoii/Kallo/commit/e4e4e7c7d129011dc2febb79b6caa45ee43b8a21))
* **mobile:** four logging and shell UI fixes ([6434a3d](https://github.com/VoMinhKhoii/Kallo/commit/6434a3d6c33d6bc0d8ecb946c53771ade27ed4c2))
* **mobile:** give the chat bubble the iOS system context menu ([abcf777](https://github.com/VoMinhKhoii/Kallo/commit/abcf777ae970ffd4433161368686cb7dff82994d))
* **mobile:** make the swipe-to-delete reveal read as one shape ([8602934](https://github.com/VoMinhKhoii/Kallo/commit/8602934f93942ae30277e14bfe638bc084b93b67))
* **mobile:** match the confirm dialog's buttons to the rest of the app ([8a73f20](https://github.com/VoMinhKhoii/Kallo/commit/8a73f201153ec9a99aaf74b275de6a919d0ba41b))
* **mobile:** open the sidebar with a swipe from anywhere ([88bf22f](https://github.com/VoMinhKhoii/Kallo/commit/88bf22f31d5f60950e1060abf98f2e2eac3bb21d))
* **mobile:** repair two defects the perf refactor introduced ([fe4a0bc](https://github.com/VoMinhKhoii/Kallo/commit/fe4a0bca58b811459507d9eced698f044e271d16))
* **mobile:** stop the logging feed collapsing to zero width ([a8f5629](https://github.com/VoMinhKhoii/Kallo/commit/a8f56292a40c1273e5f6cdfd228bb6fa649dd16b))
* **mobile:** travel the newest turn to the top on send ([420ed60](https://github.com/VoMinhKhoii/Kallo/commit/420ed601317daf29b0be754e27ffd1c7d613c845))
* **mobile:** widen macro labels and unify the confirm dialog ([f6fb1b7](https://github.com/VoMinhKhoii/Kallo/commit/f6fb1b727801a21ce6a8059b6585b604ebaaa5ef))
* **notifications:** atomic chat audience capture and server-side invite close ([792dbc9](https://github.com/VoMinhKhoii/Kallo/commit/792dbc9ee22f1cee5aa33445be557ef1b87eb7ca))
* **notifications:** e2e defect fixes — mark-seen precision, plural copy, visibility 500 ([b6babd2](https://github.com/VoMinhKhoii/Kallo/commit/b6babd2e007244d46330481930ff0cee6087be2a))
* **notifications:** exact aggregate membership, push once per open aggregate, neutral invite chip ([d6379f2](https://github.com/VoMinhKhoii/Kallo/commit/d6379f2ea23a12b7bcbc32a1604596784ecb70fb))
* **notifications:** first-mount feed healing and deterministic lock order ([f7dc646](https://github.com/VoMinhKhoii/Kallo/commit/f7dc646ddc4bc6cc52a0f2bdb74a51bd51c459e8))
* **notifications:** FOR UPDATE re-badge classification and activity watermark badge ([e38b502](https://github.com/VoMinhKhoii/Kallo/commit/e38b5026ab295dfcf5a4f0e2f4a01f1fb22af1e3))
* **notifications:** push on insert or seen-to-unseen re-badge; badge poll invalidates feed ([574c54d](https://github.com/VoMinhKhoii/Kallo/commit/574c54d6232470cea86c4e1598402e4416324d69))
* **notifications:** re-gate reply fan-out on live visibility; text-safe notify.ts ([695a3c4](https://github.com/VoMinhKhoii/Kallo/commit/695a3c4f702f1d066970f004d0bca2d50338b851))
* **notifications:** stage-2 implementation review fixes ([44aa378](https://github.com/VoMinhKhoii/Kallo/commit/44aa3789c24bfe18578216d62d23d5a9bceefc84))
* **nutrition:** scope all micronutrients by bucket ([565b54a](https://github.com/VoMinhKhoii/Kallo/commit/565b54a9b18a6eb7738e80d5df5fc31226a82818))
* **nutrition:** scope all micronutrients by bucket ([ebc6d16](https://github.com/VoMinhKhoii/Kallo/commit/ebc6d161c7f1955bf8de11eea620ee9811b6a2c7))
* **seo:** align canonical language signals ([c8d61d2](https://github.com/VoMinhKhoii/Kallo/commit/c8d61d223b8bcad2c04d3f01bd6e22c448ba2a0a))
* **seo:** align canonical language signals ([09b94c6](https://github.com/VoMinhKhoii/Kallo/commit/09b94c6cd13f09fe422b819c3c8b4860cd33994a))


### Performance

* **mobile:** stop the drawer and date picker rebuilding as they animate ([3a86cb6](https://github.com/VoMinhKhoii/Kallo/commit/3a86cb606a3cfa472e87e7faf9f6fd2403347f67))


### Refactor

* **gauge:** give the dials one owner per concept ([bdf1827](https://github.com/VoMinhKhoii/Kallo/commit/bdf182715632288b4fbe9c996dce44806029f5b0))
* **gauge:** split the strip along its own seams ([2bb3a16](https://github.com/VoMinhKhoii/Kallo/commit/2bb3a164d2895adb04c1bd3e1054328c597ec087))
* **legal-links:** open privacy and terms in an in-app browser ([952686d](https://github.com/VoMinhKhoii/Kallo/commit/952686dbf88eaf3053a4ac6c5db5c9409797d94e))
* **mobile:** address thermo-nuclear review findings ([c722528](https://github.com/VoMinhKhoii/Kallo/commit/c722528f14308726594fa52f9be4722fd2684e30))
* **mobile:** split the week strip's chevron into its own file ([0b86786](https://github.com/VoMinhKhoii/Kallo/commit/0b867863721f1caad99550205c1174653ef48743))
* **notifications:** atomic rebadge classification via upsert-set column ([905a642](https://github.com/VoMinhKhoii/Kallo/commit/905a64276c182436f401ae4b80e345c97d82b0ca))
* **notifications:** quality-review cleanups — producer helper, single catalogues ([a1320d1](https://github.com/VoMinhKhoii/Kallo/commit/a1320d15e63690de92e4393e6bf09f96e08c00dd))


### Documentation

* notification system technical design ([5370400](https://github.com/VoMinhKhoii/Kallo/commit/537040086e378092907298d56b69396c7eee6798))
* **notifications:** record accepted in-flight unfriend delivery limitation ([2c3b680](https://github.com/VoMinhKhoii/Kallo/commit/2c3b680cd4d6f1b406d48fe9d308530a24bb06eb))

## [1.12.0](https://github.com/VoMinhKhoii/Kallo/compare/v1.11.0...v1.12.0) (2026-08-22)


### Features

* **barcode:** resolve barcodes through a multi-provider chain (OFF + USDA FDC) ([2dc4a13](https://github.com/VoMinhKhoii/Kallo/commit/2dc4a13becae2d5b112cfb06b4f402d1e3619397))
* **circle:** centre each macro figure under its slice of the bar ([30ff1f5](https://github.com/VoMinhKhoii/Kallo/commit/30ff1f52ff6e6edc13c8065ba1b9d6343593eb1e))
* **circle:** rebuild the feed's hierarchy, rhythm and action row ([c065d5a](https://github.com/VoMinhKhoii/Kallo/commit/c065d5a9acb20df9208ff2e7d247e47150254c39))
* **circle:** rebuild the feed's hierarchy, rhythm and action row ([1156b91](https://github.com/VoMinhKhoii/Kallo/commit/1156b911bee0bf184d5f729366d6f858403e10f5))
* **circle:** show the logged clock time, not an elapsed span ([3922cab](https://github.com/VoMinhKhoii/Kallo/commit/3922cabf8e21d17ab46a44cab795236a6c0b54e7))
* **dashboard:** rebuild the dock around a 240° gauge dial ([4e6de7f](https://github.com/VoMinhKhoii/Kallo/commit/4e6de7f83486e9be96e40db7fb696589eb3b7b11))
* **dashboard:** rebuild the dock around a 240° gauge dial ([621793a](https://github.com/VoMinhKhoii/Kallo/commit/621793a7eaabcb18dd73bcbc7c89709ea5387d3b))
* **lib:** dissolve the lib/ root into concern folders ([35b2cbb](https://github.com/VoMinhKhoii/Kallo/commit/35b2cbbbc6f23968e0f663efddfaf240ddaf5b5d))
* light the meal composer, and give web the empty-day question ([71912f4](https://github.com/VoMinhKhoii/Kallo/commit/71912f4de24c8757eb5bd2831262294ffacd8807))
* **logging:** finalize nutrition label ocr pipeline with micronutrient support ([f734c7d](https://github.com/VoMinhKhoii/Kallo/commit/f734c7da1b6caa9b51eb6dcf5848839503ecc944))
* **logging:** streaming ticker on both platforms, lit composer, first-paint layout ([12926c6](https://github.com/VoMinhKhoii/Kallo/commit/12926c69e3031e480c0f9ef31742c2100f0dccdb))
* **nutrition-ocr:** expand micronutrients extraction and upgrade vis… ([27ec63b](https://github.com/VoMinhKhoii/Kallo/commit/27ec63bf59a1b7c0fc7b690f6c699fbb59733302))
* **nutrition-ocr:** expand micronutrients extraction and upgrade vision model ([2f46f64](https://github.com/VoMinhKhoii/Kallo/commit/2f46f6409befa16e2521b73435b2ebd91f622464))
* **scan:** read a nutrition label on mobile, and unify the scan surfaces ([fbba8a3](https://github.com/VoMinhKhoii/Kallo/commit/fbba8a35336830436f69227ff2b4fa3407a5da8a))
* **scan:** read a nutrition label on mobile, and unify the scan surfaces ([4dc8875](https://github.com/VoMinhKhoii/Kallo/commit/4dc8875d62d6cd7b1e9d85fdd03b118a6cbf7c2f))
* **seo:** make the site discoverable, and stop describing it as Vietnamese-only ([a9344a1](https://github.com/VoMinhKhoii/Kallo/commit/a9344a1fc12de5d64648d25b8c919269ff4cb959))
* **seo:** name the category "nutrition tracker", not meal or calories ([a4ab128](https://github.com/VoMinhKhoii/Kallo/commit/a4ab128c537494e4315ccad389dda3952aa64b5c))
* **seo:** put the hook in the title, and stop pages dropping their og:image ([c881307](https://github.com/VoMinhKhoii/Kallo/commit/c881307d1deeb1314696de9712eed825a39b9bc5))
* **seo:** put the hook in the title, and stop pages dropping their og:image ([920d826](https://github.com/VoMinhKhoii/Kallo/commit/920d82608e2b64221dba37cc54b9232fbdf689a7))
* **seo:** reposition the en metadata from Vietnamese-only to global ([1c529b6](https://github.com/VoMinhKhoii/Kallo/commit/1c529b63c55de152c86b1cbba10138f6533e6fe3))
* **web:** let the server say where the composer goes ([ef65c1b](https://github.com/VoMinhKhoii/Kallo/commit/ef65c1bd0afa234d10dba99f1e515e5df30d8299))


### Bug Fixes

* address adversarial review findings ([447672c](https://github.com/VoMinhKhoii/Kallo/commit/447672c109bfb01a5b9b82f66c7e6e8921b77f01))
* **ai:** stop counting bone weight as meat in grounded estimation ([3841a57](https://github.com/VoMinhKhoii/Kallo/commit/3841a5784d12f7bc5d7479ba929fd56a64535979))
* **ai:** stop counting bone weight as meat in grounded estimation ([d4579a5](https://github.com/VoMinhKhoii/Kallo/commit/d4579a5c573a74af2d48b23dc73ccf80f56ae223))
* **biome:** organize imports/exports in lib/ai/gemini.ts ([147cb10](https://github.com/VoMinhKhoii/Kallo/commit/147cb10322a6448323e6ad4e1586fd7c6d396b36))
* **circle:** bar to 6pt, macro figures to ink ([ad5ece6](https://github.com/VoMinhKhoii/Kallo/commit/ad5ece66b7c47b7fc8b50740a4d7a5b3bff3a5c4))
* **circle:** one rule per day boundary, bold the author name ([1e82f25](https://github.com/VoMinhKhoii/Kallo/commit/1e82f255c7ca79b799b18aeea12efc8c3d171de7))
* **circle:** take the weight back out of the feed's nutrition block ([8847e40](https://github.com/VoMinhKhoii/Kallo/commit/8847e4019353b738c3a33f175f9036e9b855d9e5))
* **ci:** refactor barcode scanner dialog under 200 lines threshold ([871d2b2](https://github.com/VoMinhKhoii/Kallo/commit/871d2b2a344247de391d1a8e4623d1fa93dcb38d))
* **ci:** resolve tsc build errors and test import paths for label ocr ([62dff72](https://github.com/VoMinhKhoii/Kallo/commit/62dff72002e47221ae7eba76ea3daeaa162c814f))
* land the composer where it belongs instead of flying it there ([6e7df77](https://github.com/VoMinhKhoii/Kallo/commit/6e7df77f3a92231dd624db445ed6d3734e796ee0))
* **logging:** optimize barcode scanner framerate, format filter, and scan bounds ([2769cf4](https://github.com/VoMinhKhoii/Kallo/commit/2769cf477d81a0b597a20e16927784b3264555cf))
* **mobile:** keep the auth session stream alive across gotrue errors ([0a0ff04](https://github.com/VoMinhKhoii/Kallo/commit/0a0ff04c0363ef4a5f3f5a5322d976d9533e834a))
* **mobile:** keep the auth session stream alive across gotrue errors ([93199da](https://github.com/VoMinhKhoii/Kallo/commit/93199daa0abf1a9fff18d9fa01a86caadb74f1d4))
* **mobile:** keep the composer halo off the meal cards ([428316b](https://github.com/VoMinhKhoii/Kallo/commit/428316b375a15156a2fe8ce4585468d363cb93e5))
* **nutrition:** stop the composition bar collapsing to zero width ([c3e8b67](https://github.com/VoMinhKhoii/Kallo/commit/c3e8b6792895562dc57bd67d813468e321687b22))
* **nutrition:** stretch the composition bar's segments to the bar height ([0e66e99](https://github.com/VoMinhKhoii/Kallo/commit/0e66e99dbdaa695cbaa1bb5cf7c76254287b521c))
* **ocr:** address CodeRabbit logic findings on the hardening PR ([7d10b59](https://github.com/VoMinhKhoii/Kallo/commit/7d10b59f387a52545465369dcf0ac9c451010c39))
* **ocr:** address CodeRabbit UI and lifecycle findings ([b202d30](https://github.com/VoMinhKhoii/Kallo/commit/b202d307ec215931033346992cb5ec1f0b51b33d))
* **ocr:** fix seam-test CI flake and restore Flutter barcode scan window ([846bfdb](https://github.com/VoMinhKhoii/Kallo/commit/846bfdb00fc73e3c456b59f9ece39523a30bfb1f))
* **ocr:** harden nutrition label OCR data flow and execution lifecycle ([bc450db](https://github.com/VoMinhKhoii/Kallo/commit/bc450db4011d028caee6b18f4639385909fe3b1d))
* **ocr:** read thousands groups as thousands, not decimals ([d1b2fbf](https://github.com/VoMinhKhoii/Kallo/commit/d1b2fbf93350828324fbb5385d9a83b2fe8b5d08))
* **ocr:** stop advertising server-side HEIF, pluralize serving label ([ed78138](https://github.com/VoMinhKhoii/Kallo/commit/ed78138a1c6de253eade7ca0372fef7f77888dfb))
* **security:** sanitize previewUrl in ocr-scanner-tab to resolve CodeQL alert ([eed29cb](https://github.com/VoMinhKhoii/Kallo/commit/eed29cb712bc34dbedd943d0e7bec121617a9050))
* **security:** stop emitting a CSP directive that report-only ignores ([8aed570](https://github.com/VoMinhKhoii/Kallo/commit/8aed570728dbea7b909db98d7b569d0266faba83))
* **security:** stop emitting a CSP directive that report-only ignores ([04bc627](https://github.com/VoMinhKhoii/Kallo/commit/04bc6278f5edee3f0cabd84ced9afc8666074acf))
* **seo:** drop the hook from the Vietnamese title ([0cc3334](https://github.com/VoMinhKhoii/Kallo/commit/0cc3334aba85c8d43dc14d8b1f827ba6ae0d44b1))
* **seo:** restore "Trình theo dõi" to the Vietnamese title ([f368933](https://github.com/VoMinhKhoii/Kallo/commit/f3689339210c2fabd22acbe1f676d81704a487d0))
* **seo:** reword the Vietnamese title ([c44dca5](https://github.com/VoMinhKhoii/Kallo/commit/c44dca525fbcfefdf77e10762d5e5b656a558479))
* **test:** use direct wikimedia image URL with browser User-Agent in label-ocr live test ([11cade3](https://github.com/VoMinhKhoii/Kallo/commit/11cade3a4d5e2d75eee7c323aa211ddf53b9e91b))
* **web:** stop the halo being cut off by its own box, and stage its entrance ([5163836](https://github.com/VoMinhKhoii/Kallo/commit/5163836cc5ccaadddba483583a6d9760bb68d22f))


### Refactor

* **ai:** decompose the meal pipeline into named concern folders ([15cb62b](https://github.com/VoMinhKhoii/Kallo/commit/15cb62b300f67db983f9c907222e23be6fd95044))
* **ai:** extract gemini-provider module to satisfy file size limit ([3d27e85](https://github.com/VoMinhKhoii/Kallo/commit/3d27e8590cc3a65355892c900eba67ac3514b62a))
* **ai:** make the gross+refuse schema permanent, not a toggle ([3bd8013](https://github.com/VoMinhKhoii/Kallo/commit/3bd8013e805eb249404a568dc51ebd4448f739bc))
* **ai:** restructure the rest of lib/ai into concern folders ([43e29ea](https://github.com/VoMinhKhoii/Kallo/commit/43e29eae39e3bc976d214185123da94a2a144059))
* **app:** thin the fat route handlers and lift admin out of the route tree ([21c8488](https://github.com/VoMinhKhoii/Kallo/commit/21c84883ba82eb9a4a6404aade93f1f32a7e4d72))
* **circle:** split the feed widgets under the 200-line gate ([1afa874](https://github.com/VoMinhKhoii/Kallo/commit/1afa8747f64cbc50c9e3145ba8fb80767409752c))
* **components,hooks:** break the layering inversion and split the over-cap folders ([3b9d7b4](https://github.com/VoMinhKhoii/Kallo/commit/3b9d7b431535d1ca1106f33a63a9113f26dec9dd))
* **dashboard:** give the dial one owner and close the feature boundary ([a2e4f73](https://github.com/VoMinhKhoii/Kallo/commit/a2e4f7349dc742c95b832b81c9a4ea79d2ffd7cd))
* fix what the quality review found in this branch ([a0d0a92](https://github.com/VoMinhKhoii/Kallo/commit/a0d0a925b8face699ffca1cd8858094ebda6a5aa))
* **lib:** group lib/ by function — 38 top-level entries down to 12 ([0fc7a77](https://github.com/VoMinhKhoii/Kallo/commit/0fc7a77fe62d5d31aaa594b7a412f9f60700cc28))
* **lib:** merge billing, split actions, onboarding, admin and contracts ([8d9d8f7](https://github.com/VoMinhKhoii/Kallo/commit/8d9d8f72718168e43e7e3f51d7d8de0fee9de698))
* **lib:** merge groups and chat-groups into lib/social ([cf7cb5a](https://github.com/VoMinhKhoii/Kallo/commit/cf7cb5a4deb157ec37cfa27e3d595b64cf10d08b))
* **mobile:** drop the redundant session fallback and duplicate observer ([7beffdc](https://github.com/VoMinhKhoii/Kallo/commit/7beffdc4fd8b554e832a57075c066cc8120ae331))
* **mobile:** restructure the Flutter tree ([4f260f6](https://github.com/VoMinhKhoii/Kallo/commit/4f260f651347829f2f3fe2b6f795832d3ae996cb))
* **scan:** one field widget, and a folder that can be scanned ([5127394](https://github.com/VoMinhKhoii/Kallo/commit/512739424a340269f893d06b0476c13a46bb0c47))
* **scan:** rebuild the label review as a readout, not a form ([a2701b0](https://github.com/VoMinhKhoii/Kallo/commit/a2701b0b3f01025e9bc427de8aeb2307b51f69ea))
* **scripts,i18n:** reorganise scripts and split the message catalogues ([8626dac](https://github.com/VoMinhKhoii/Kallo/commit/8626dac8d5edd8d087ad82c00c2c8a2f1c5dc82f))
* **theme:** one macro palette app-wide ([34e9007](https://github.com/VoMinhKhoii/Kallo/commit/34e900766f02d0b30f3965004af7260cfd444f42))
* **ui:** drop the lines that only restated the title ([c10e797](https://github.com/VoMinhKhoii/Kallo/commit/c10e7977ee39c60f695b4a379e2ab6ea2a1295c5))
* **ui:** extract OcrModeToggle to satisfy component file size limit ([3d31659](https://github.com/VoMinhKhoii/Kallo/commit/3d31659f3f07cdd22386155ccd0071928f98709b))

## [1.11.0](https://github.com/VoMinhKhoii/Kallo/compare/v1.10.0...v1.11.0) (2026-08-13)


### Features

* **ai:** define the edible/gross mass basis and derive it from refusePct ([7abc5ee](https://github.com/VoMinhKhoii/Kallo/commit/7abc5ee34e67f7efc6af6cf0aad5e253b60eab79))
* **auth:** mint Google ID tokens on our own origin for web sign-in ([4a45180](https://github.com/VoMinhKhoii/Kallo/commit/4a45180a406b30294db14d4b2768e0c4633c8c79))
* **auth:** show Kallo on the Google consent screen for web sign-in ([5dc21df](https://github.com/VoMinhKhoii/Kallo/commit/5dc21df3650c7dc35344dda0ae6f52e2660a2264))
* **billing:** add Paddle-backed web checkout ([f912a51](https://github.com/VoMinhKhoii/Kallo/commit/f912a512eac19aef2fcac40e3ca2c5369e7db36d))
* **data:** land NIN enrichment migration ([c45cfc3](https://github.com/VoMinhKhoii/Kallo/commit/c45cfc309595b4bfcc0a76cfc8b9dda5e0a1a00e))
* **db:** NIN foods-table enrichment pipeline (additive-only, dev-gated) ([dda1f5d](https://github.com/VoMinhKhoii/Kallo/commit/dda1f5d334c18dd4fe08dc3f8fba3ad687d0ecd6))
* **db:** NIN foods-table enrichment pipeline (additive-only) ([0004ba2](https://github.com/VoMinhKhoii/Kallo/commit/0004ba28f57e1db8524aa359a105bcc563fa6d9a))
* **landing:** open signup and point the waitlist at the mobile launch ([3579013](https://github.com/VoMinhKhoii/Kallo/commit/3579013d3726c2632a17d2ba399fa58a11bde83a))
* **nutrition:** 7d/30d/90d ranges, column selection, and a scope toggle that greys instead of moving ([cc1c8a3](https://github.com/VoMinhKhoii/Kallo/commit/cc1c8a32a952f4bbc6903386aa320ea9059dcccc))
* **nutrition:** compare the calorie figure against the previous period ([d6b2645](https://github.com/VoMinhKhoii/Kallo/commit/d6b26454365dfe700a5ef8461ad62ad1d5992eed))
* **nutrition:** food icons for the macro legend, one line again ([b722435](https://github.com/VoMinhKhoii/Kallo/commit/b72243539539f414755dbbf6a40489869bf137f0))
* **nutrition:** localized macro legend labels, evenly spaced ([ce25ac0](https://github.com/VoMinhKhoii/Kallo/commit/ce25ac0e6294d06ea4167e1c3333c8c239d0a199))
* **nutrition:** name the scope switch, day-first dates, shared empty state ([61ba15d](https://github.com/VoMinhKhoii/Kallo/commit/61ba15d4d88616c84a3e28ed71109f4dcad5795e))
* **nutrition:** offer 7d/30d/90d, brighten the chart, fix scope drift ([8187621](https://github.com/VoMinhKhoii/Kallo/commit/8187621b46db8179f7ab8d21a31b53b44f49384e))
* **nutrition:** selection re-scopes the page, yellow fat, zeroed empty state ([5f58ec5](https://github.com/VoMinhKhoii/Kallo/commit/5f58ec551163fdfcc63e6881d9339796a4dda19b))
* **nutrition:** yellow fat band, calendar week, tap a column for its micros ([c0cda17](https://github.com/VoMinhKhoii/Kallo/commit/c0cda175c13e1723388b2fded7973b9d5899d046))


### Bug Fixes

* **ai:** address CodeRabbit full-review findings on the refuse path ([dbd432f](https://github.com/VoMinhKhoii/Kallo/commit/dbd432f31694b1e5c09ef72a08ed281c26414df8))
* **ai:** address timeout review feedback ([85e82d8](https://github.com/VoMinhKhoii/Kallo/commit/85e82d81b9b8c869c94f63786d1d5f45405a1168))
* **ai:** bound cold matching before Call 2 ([d8780ae](https://github.com/VoMinhKhoii/Kallo/commit/d8780ae44df410e7a392d50e7f2c67b248cc7572))
* **ai:** bound cold matching before Call 2 ([384cc8a](https://github.com/VoMinhKhoii/Kallo/commit/384cc8a0dfeadc9917711dcb4f13a679887220ff))
* **ai:** harden refuse classification against fold collisions ([883fa72](https://github.com/VoMinhKhoii/Kallo/commit/883fa72614dd07d5892a096a62bb37f9fe852f03))
* **ai:** map flushed macros by meal identity ([f57cf1a](https://github.com/VoMinhKhoii/Kallo/commit/f57cf1ac01dda953113571dd172e8a35b2a8e33d))
* **ai:** map flushed macros by meal identity ([f3f2663](https://github.com/VoMinhKhoii/Kallo/commit/f3f26635d9418320ef5501df65a7cb128b59bafd))
* **ai:** stop saturated lexical scores deciding candidate order ([da88be7](https://github.com/VoMinhKhoii/Kallo/commit/da88be7052854a63f0ce1b70541d68b6ebc824d1))
* **auth:** clear the Google button when the ID token exchange throws ([020fb59](https://github.com/VoMinhKhoii/Kallo/commit/020fb59ace487884fb30107286f7e65d9e462941))
* **auth:** say why Google sign-in fell back to the redirect flow ([cd475c3](https://github.com/VoMinhKhoii/Kallo/commit/cd475c3c33eb5afcc1c11d60be8147ee8c36b0f4))
* **auth:** treat a blank GOOGLE_WEB_CLIENT_ID as unconfigured ([b33dc83](https://github.com/VoMinhKhoii/Kallo/commit/b33dc839ac8cb2f7272e87956117aaf62c77c52b))
* **billing:** correct the Terms' deletion promise and stop offering web lifetime ([133412d](https://github.com/VoMinhKhoii/Kallo/commit/133412d6190b755680c0b3ee903cc9d89b18e5ea))
* **billing:** keep the deferred-plan filter out of the error log ([014ac81](https://github.com/VoMinhKhoii/Kallo/commit/014ac814f1d666087b3ef511745f447b69dc8ddc))
* **billing:** stop a superseded poll caching a stale entitlement snapshot ([4c82b32](https://github.com/VoMinhKhoii/Kallo/commit/4c82b3221c8e6e2614ca289ba5cbaf81fa6a69af))
* **data:** address CodeRabbit findings — row-identity clone dedupe, stricter schemas ([0b995a6](https://github.com/VoMinhKhoii/Kallo/commit/0b995a6f3c64c6b364416f7c4aff020a933b8141))
* **data:** harden NIN enrichment landing ([ca17fc8](https://github.com/VoMinhKhoii/Kallo/commit/ca17fc800588faa06ff87ec87ce3e1c34a086b9a))
* **data:** prepared NIN composites are cooked, not raw ([7ee6254](https://github.com/VoMinhKhoii/Kallo/commit/7ee6254db989bf62e47bf7331bab3cddf6eef67d))
* **data:** review NIN ingestion decisions ([eed32e4](https://github.com/VoMinhKhoii/Kallo/commit/eed32e48bc4d54197650d9d75e70000d405d798d))
* **db:** repair alcohol rows missing ethanol energy ([f245a5f](https://github.com/VoMinhKhoii/Kallo/commit/f245a5f5cd3a88d214dda4740675164263a84b01))
* **landing:** fill the comparison panels, and make a covering card read as depth ([16af251](https://github.com/VoMinhKhoii/Kallo/commit/16af2519378e42791c21965ae5321036707830c6))
* **landing:** let the meal cards fill the panel they sit in ([414833d](https://github.com/VoMinhKhoii/Kallo/commit/414833debc29c3dfd61e02aab5d50cb390f960ac))
* **landing:** make a covering card read as depth, not as a crop ([a25f717](https://github.com/VoMinhKhoii/Kallo/commit/a25f717e3c6855e31182a8bb8ff46ad4886fb89d))
* **nutrition:** a selected column keeps its colour even when the scope drops it ([12430c7](https://github.com/VoMinhKhoii/Kallo/commit/12430c77a5d273ab365941befd79921cd3e4d23e))
* **nutrition:** address CodeRabbit review — selection, a11y, and contracts ([3f3c5d4](https://github.com/VoMinhKhoii/Kallo/commit/3f3c5d4a8373c464949ec91b9e84e917adc3be18))
* **nutrition:** clear the bucket selection when the range changes ([259fced](https://github.com/VoMinhKhoii/Kallo/commit/259fced446592ff9bee63e8135857a771b65f260))
* **nutrition:** grey the set-aside columns instead of dropping them ([3c6689c](https://github.com/VoMinhKhoii/Kallo/commit/3c6689cecfd742f5b7cfa8d18131557331a94b72))
* **nutrition:** keep the trend bars weekly and steady across day scope ([84d9d30](https://github.com/VoMinhKhoii/Kallo/commit/84d9d30ed6cf977834cfc7b3cdd73c8c86471b46))
* **nutrition:** one day set per card, and an axis that fits the data ([ce56d1b](https://github.com/VoMinhKhoii/Kallo/commit/ce56d1b38dcf8f01815a59997db1eb7cafa8f09f))
* **nutrition:** pin the source line, box the empty state, keep data on switch ([6e30a20](https://github.com/VoMinhKhoii/Kallo/commit/6e30a20f33c4bd3b223733f40c8bd0cf87b43216))
* **nutrition:** the scope toggle greys columns, it never moves them ([682e71b](https://github.com/VoMinhKhoii/Kallo/commit/682e71b33e5889cf5cf3b2328d127e418811fb08))
* **portion:** make every declared prior reachable, and add head piece priors ([a43ead6](https://github.com/VoMinhKhoii/Kallo/commit/a43ead6cd36800ae50530b4c6a026242d2b1466f))
* **portion:** stop diacritic folding from routing bún to clarify ([d1267f7](https://github.com/VoMinhKhoii/Kallo/commit/d1267f74c31fa09a83ae1825630bbfdcd2eb5777))
* repair alcohol row energy values ([0ade5b7](https://github.com/VoMinhKhoii/Kallo/commit/0ade5b7edb7af753cede226ddf40a125433d284d))
* **search:** autocomplete route enforces its own similarity floor ([8e5382b](https://github.com/VoMinhKhoii/Kallo/commit/8e5382b4207ec63c15a02fe7baadbd07e5e26f43))
* **search:** rank on the best-matching field, not name_primary ([fbd6f56](https://github.com/VoMinhKhoii/Kallo/commit/fbd6f5633bf859829b33c3c4a201da1571f1bb7b))
* **security:** allow Google Identity Services through the CSP ([a3e2d97](https://github.com/VoMinhKhoii/Kallo/commit/a3e2d97a23fb4dd0cee564c9465ea18c73171748))


### Refactor

* **billing:** split the paywall's purchase machine out of the dialog ([6788aca](https://github.com/VoMinhKhoii/Kallo/commit/6788acae9f56478a35d18619acd913d4b65b8dfe))
* **data:** simplify NIN enrichment modules ([330ebc5](https://github.com/VoMinhKhoii/Kallo/commit/330ebc5893da651753586646eb7b57d644969db2))
* **nutrition:** one zero-state builder, drop a wrapper, fix a layer ([232ea03](https://github.com/VoMinhKhoii/Kallo/commit/232ea03887a1034e58abdd86c80fb17b8de6cfc1))
* **nutrition:** plain kcal, figure back on top, "All" for logged days ([da0d4ca](https://github.com/VoMinhKhoii/Kallo/commit/da0d4cac28a573a6f8b66ed593f7ca1a912c5e2a))
* **nutrition:** switch to the top-right corner, scope named in the title ([0dc9472](https://github.com/VoMinhKhoii/Kallo/commit/0dc9472231c686126d3f8d9904709237e2341ba0))
* **portion:** one folded index for concepts and units ([e8fc71f](https://github.com/VoMinhKhoii/Kallo/commit/e8fc71f9ca5b97a8fcbd2c71492f665479133f28))
* **theme:** adopt #FCFCFC as the app canvas on both platforms ([208a1ef](https://github.com/VoMinhKhoii/Kallo/commit/208a1ef9fda604dd9e50988012e335292b2d4a6e))


### Documentation

* bring the README up to date ([6a87208](https://github.com/VoMinhKhoii/Kallo/commit/6a8720849a8ec34edc3375b1b821b5abc7146435))
* bring the README up to date ([d537ca5](https://github.com/VoMinhKhoii/Kallo/commit/d537ca5e2ffc6a384052240beb1c6ae3af5e4b76))
* bring the README up to date, and keep eval captures out of git ([a29a466](https://github.com/VoMinhKhoii/Kallo/commit/a29a466a9c16e511bb5787a7c4a6562a228afbda))
* bring the README up to date, and keep eval captures out of git ([93ec9bc](https://github.com/VoMinhKhoii/Kallo/commit/93ec9bc71e765870d2ffb783815b9568e7cb82c4))
* **enrich:** record dev-DB validation results ([0b36385](https://github.com/VoMinhKhoii/Kallo/commit/0b36385796495745d78a793fa2c24e0719703e30))
* **enrich:** record end-to-end pipeline validation ([0c3307e](https://github.com/VoMinhKhoii/Kallo/commit/0c3307e8cf2317b0f8fc7a86285ca99e82b09aef))
* **legal:** state an actual refund policy ([ed6e57c](https://github.com/VoMinhKhoii/Kallo/commit/ed6e57c361fd28e19cacad268c1dba93cb6af5b0))
* **legal:** state an actual refund policy, not just who handles refunds ([8b5fba2](https://github.com/VoMinhKhoii/Kallo/commit/8b5fba22551b1772ee0f4495f19f75cfa4447055))

## [1.10.0](https://github.com/VoMinhKhoii/Kallo/compare/v1.9.0...v1.10.0) (2026-08-09)


### Features

* **ai:** explicit-state candidate filter + basis-rule final check ([e4892b1](https://github.com/VoMinhKhoii/Kallo/commit/e4892b1fa6483fe5315fc3d3f290eb22d18454d2))
* **ai:** require every Call-2 macro triple; self-scope the translation pipeline ([222ac15](https://github.com/VoMinhKhoii/Kallo/commit/222ac15e84d1e311cd20c27c2ff5ee5001283123))
* **docs:** bilingual documentation site at /docs ([866794d](https://github.com/VoMinhKhoii/Kallo/commit/866794d6873557d6d69e28ebaf338112b2163a31))
* **docs:** bilingual documentation site at /docs ([1555ed0](https://github.com/VoMinhKhoii/Kallo/commit/1555ed0cc6c40e04d2d6174e1273d97c274064a2))
* **docs:** remove the hub, widen the measure to fit titles on one line ([ccb2055](https://github.com/VoMinhKhoii/Kallo/commit/ccb20550756679cde22aabe8ad0385ccaa026dae))
* **docs:** replace the sidebar with a footer directory ([d66863d](https://github.com/VoMinhKhoii/Kallo/commit/d66863dd2d6417731f4efd9b3e2e1b5da6e89802))
* **email:** dark ("inverse") theme with the cream Kallo wordmark ([92dbc0c](https://github.com/VoMinhKhoii/Kallo/commit/92dbc0c3e89a8f03c4d0d98188ca01898a64bbd3))
* **email:** route all mail through Resend + add hero waitlist ([2aa6591](https://github.com/VoMinhKhoii/Kallo/commit/2aa659167c91c55d27e4f72e04e8d88744d2273b))
* **email:** send all email through Resend and add a hero waitlist ([1d3039f](https://github.com/VoMinhKhoii/Kallo/commit/1d3039f4aa877366a6d822d83c58d5895507c72b))
* **landing:** card-local hover art, waitlist CTA, monochrome type ([2d961b7](https://github.com/VoMinhKhoii/Kallo/commit/2d961b71fa18c11172171ef15e52e6f6edb84701))
* **landing:** dim the paint on espresso, cards back in the fold, mobile art ([96ca4b5](https://github.com/VoMinhKhoii/Kallo/commit/96ca4b5d5165c7f28c0658868b67a19c9a948e59))
* **landing:** hero design lab with switchable compositions ([f5b300a](https://github.com/VoMinhKhoii/Kallo/commit/f5b300aee191478733763d9112bdb615d0d00a1b))
* **landing:** hero design lab, and retire the v3 globe ([bb21894](https://github.com/VoMinhKhoii/Kallo/commit/bb21894300539f7d283c41ad49fe81a3e237daa7))
* **landing:** mirror the app's meal card, docs footer, mobile hero ([d745cb3](https://github.com/VoMinhKhoii/Kallo/commit/d745cb359ee25ec691e5b0685b488b340124a602))
* **landing:** one composition, working header, footer, inverted card art ([1243024](https://github.com/VoMinhKhoii/Kallo/commit/124302492ea304678d75c6c4ea4e635a895e17d7))
* **landing:** rebuild the landing page — hero, proof section, pricing ([#258](https://github.com/VoMinhKhoii/Kallo/issues/258)) ([71d2c00](https://github.com/VoMinhKhoii/Kallo/commit/71d2c001c90be44a9018e9104878826693b41693))
* **landing:** touch detection that works, unstretched cards, full-width grid ([509f9d2](https://github.com/VoMinhKhoii/Kallo/commit/509f9d2b26ce64ec5dd81ef1b1f88836f8c939e2))
* **landing:** waitlist in the meal-input pill, underlined headline ([5309e67](https://github.com/VoMinhKhoii/Kallo/commit/5309e6747c4dc1959a29f08747172c3c7b9725e5))
* **logging:** picked dishes become blue text in the composer ([3645649](https://github.com/VoMinhKhoii/Kallo/commit/36456493856a46fe9fbcc4170debdd9cda7498f1))
* **logging:** relog past dishes and meals from a `/` picker ([5a48363](https://github.com/VoMinhKhoii/Kallo/commit/5a48363c68bbbe78dd4e32601d16fd8fd2433397))
* **logging:** relog past dishes/meals through the editable review card ([b5666a8](https://github.com/VoMinhKhoii/Kallo/commit/b5666a8d10ad2a7102135a52c8f490182a88010a))
* **logging:** route relog picks through the editable review card ([9eef0aa](https://github.com/VoMinhKhoii/Kallo/commit/9eef0aa3b8776e0cea92fa411ba6e17097ef2332))
* **mobile:** port `/` relog to the Flutter composer ([d5707af](https://github.com/VoMinhKhoii/Kallo/commit/d5707afc2ce566cf87f18452d53183477384df8d))
* **mobile:** port `/` relog to the Flutter composer, fix macro readout wrap ([eb77203](https://github.com/VoMinhKhoii/Kallo/commit/eb772036c8df21ebb864fa23c95698f7fdbf9456))
* **mobile:** raise icons to 24, ink settings rows, grey the canvas ([d7c5777](https://github.com/VoMinhKhoii/Kallo/commit/d7c57770bd8dfc6b62fb74daaebd8422acbcd163))
* **mobile:** raise icons to 24, ink settings rows, grey the canvas ([8419683](https://github.com/VoMinhKhoii/Kallo/commit/8419683518729941ffeb96e6213a8f2e72744c9b))
* **portion:** draw the portion slider as a graduated measuring ruler ([dc60abb](https://github.com/VoMinhKhoii/Kallo/commit/dc60abbfaaf74b8b7ef545b62907f24cbc4dcfdd))
* **portion:** make the ruler a tape measure, and label pieces individually ([34b7220](https://github.com/VoMinhKhoii/Kallo/commit/34b722042d6831cfe4dee50681fd006099f90a3f))
* **portion:** port the visual portion clarity picker to Flutter ([7c5e585](https://github.com/VoMinhKhoii/Kallo/commit/7c5e5859c6e743e8d1f3b098f3d0b107d7a59360))
* **portion:** port visual portion clarity to Flutter, as a tape measure ([515762b](https://github.com/VoMinhKhoii/Kallo/commit/515762b010a1d4cf3bb3b326c47c81ea7b8f7293))


### Bug Fixes

* address CodeRabbit review — garbage embeddings, gate denominator, alias hijack ([e0e713e](https://github.com/VoMinhKhoii/Kallo/commit/e0e713e5031c8d0501e6f00e007d42e1ea661dc2))
* address pre-ship review — CI lease env, rerun no-op, materiality gate ([6abe041](https://github.com/VoMinhKhoii/Kallo/commit/6abe041b21013715d93b283e665ea19f034497dd))
* **ai:** close two oil double-count gaps found in review ([de772ea](https://github.com/VoMinhKhoii/Kallo/commit/de772eaaed0ce9beb79608a24288f90d4fad749e))
* **ai:** gate withheld ingredients per-item, not per-meal ([78852f4](https://github.com/VoMinhKhoii/Kallo/commit/78852f49decb291695e8996fc60dcb6fb02efdf6))
* **ai:** make mì gói reachable; stop a dry row reading as a bowl ([d95922b](https://github.com/VoMinhKhoii/Kallo/commit/d95922b8c5bb3ad3382f2b2f3e15f4084a0ad652))
* **ai:** make the fat ceiling bound every displayed bound, and fix two oil misreads ([2572c5a](https://github.com/VoMinhKhoii/Kallo/commit/2572c5a2371dc681e7f9c94f5f17f4ed6965aa6a))
* **ai:** mì-gói zero-candidates incident — required macros, translated USDA, self-scoping pipeline ([5b3f46e](https://github.com/VoMinhKhoii/Kallo/commit/5b3f46e889b0526b091112fae898a4e0f2be58cd))
* **ai:** stop `miến` matching `miếng`, and retire the portion ask-back ([7b8e8af](https://github.com/VoMinhKhoii/Kallo/commit/7b8e8afba68bf61f604e4ea2dc38448bc93423bf))
* **ai:** stop `miến` matching `miếng`, and retire the portion ask-back ([4e0bad9](https://github.com/VoMinhKhoii/Kallo/commit/4e0bad9d3761d6746c34be40928d6dadcd7453b3))
* **ai:** stop the server deleting cooking oil, and fix three matching defects ([621ca16](https://github.com/VoMinhKhoii/Kallo/commit/621ca1611de7e195e379588fab2f71cd7578150d))
* **ai:** stop the server deleting cooking oil, and fix three matching defects ([5be5b65](https://github.com/VoMinhKhoii/Kallo/commit/5be5b65f84cae86f49b292faaf849bb9476d7cd6))
* **ai:** stop unmatched starches shipping 0g carbs; teach the trace v2 ([6ccdcea](https://github.com/VoMinhKhoii/Kallo/commit/6ccdcea8687162f1fc94f4fb84aeecdd7f96d4f7))
* **data:** curate broth search names ([e260377](https://github.com/VoMinhKhoii/Kallo/commit/e2603772d60f5925f2d2791a5d5f527e5ab5a8d9))
* **data:** curate broth search names ([9631745](https://github.com/VoMinhKhoii/Kallo/commit/9631745761cf857d0f268e96019473f7a21465fb))
* **deploy:** make broth curation reset-safe ([f3166bd](https://github.com/VoMinhKhoii/Kallo/commit/f3166bd5e4951e844e5a56b47cfc760e4b650895))
* **deploy:** move embedding completion check into backfill ([d0caaf4](https://github.com/VoMinhKhoii/Kallo/commit/d0caaf43d43834daa9e9ed112b74c8574f5225b2))
* **deploy:** run the embedding backfill on Vertex too ([f49b58a](https://github.com/VoMinhKhoii/Kallo/commit/f49b58a3436da674f08c4f5283b63e8c952b64de))
* **docs:** correct the data-residency claim and act on review findings ([8970940](https://github.com/VoMinhKhoii/Kallo/commit/8970940aa195a44e8e1a7f69de3429750f94d90e))
* **docs:** left-align the pager on one column, enlarge the wordmark ([f600873](https://github.com/VoMinhKhoii/Kallo/commit/f6008732b08e8e2ae7e0e58ecca4739ec455b8f4))
* **eval:** drop scratch files committed by a too-broad git add ([aaa5a76](https://github.com/VoMinhKhoii/Kallo/commit/aaa5a76028049947f3b8051b0314dcba8aea4a89))
* **eval:** stamp fixture provenance with the capture's exact instant ([2f24ed6](https://github.com/VoMinhKhoii/Kallo/commit/2f24ed696fc40077edf1e73d415f692f0f726429))
* **landing,docs:** address actionable CodeRabbit comments ([06cba0c](https://github.com/VoMinhKhoii/Kallo/commit/06cba0c0bce1cd071911f23a78738e6e08038ff7))
* **logging:** align macro cells on the figures, with the label beside them ([2f85cc1](https://github.com/VoMinhKhoii/Kallo/commit/2f85cc19f7d01281c151c2b30a08d8834bbdf84f))
* **logging:** align the meal card's columns, unhide long names, keep word order ([1dd9db7](https://github.com/VoMinhKhoii/Kallo/commit/1dd9db7253ade1379f5cc8ec522d042104e69951))
* **logging:** label a mixed relog meal, and stop the card cutting its numbers ([cca37b9](https://github.com/VoMinhKhoii/Kallo/commit/cca37b9a11d25b47da47f4c55110c334d5dcd15f))
* **logging:** left-align the macro figures so no label is stranded ([450647b](https://github.com/VoMinhKhoii/Kallo/commit/450647bc30e7243856790254c13cba27adce3cb4))
* **logging:** make the confirm button's `disabled` actually disable ([31b82bc](https://github.com/VoMinhKhoii/Kallo/commit/31b82bcfcdcc7ebfd5afcc93d7c0f547d46d405e))
* **logging:** paint the unconfirmed meal card white on the reveal too ([53d3122](https://github.com/VoMinhKhoii/Kallo/commit/53d3122561ffaa327defcedc91d67ee6108bc6ae))
* **logging:** stop the edit-mode meal row hiding every dish name ([be29f36](https://github.com/VoMinhKhoii/Kallo/commit/be29f3674a8bc16b74165ef84842562fd617df6a))
* **logging:** stop the relog write test from touching a real account ([bf826c1](https://github.com/VoMinhKhoii/Kallo/commit/bf826c182138921cf250674b891ebc76379d1928))
* **logging:** stop three-digit macros shrinking, and hold the row still in edit ([a8b9eba](https://github.com/VoMinhKhoii/Kallo/commit/a8b9eba5a7469beab3213fef664453a6a86838df))
* **mobile:** compact logging glyphs, tighter chosen wash, real red ([dca9ac0](https://github.com/VoMinhKhoii/Kallo/commit/dca9ac0bbd8e408e5c3034372d248b9c4a90c6bd))
* **mobile:** danger red clears AA, wash back on the ink layer ([d740134](https://github.com/VoMinhKhoii/Kallo/commit/d740134f37b4fa9907c20634473ac1d3229c0cdf))
* **mobile:** repair call sites left behind by the token moves ([787a040](https://github.com/VoMinhKhoii/Kallo/commit/787a04030c4ed43963754367b344cc5234906037))
* **mobile:** repair relog retry, staged-panel staleness and stage idempotency ([e3b130b](https://github.com/VoMinhKhoii/Kallo/commit/e3b130b57b185f65104522bf4a9912a54886fae5))
* **mobile:** stop the toast inheriting Flutter's yellow underline ([9ffff20](https://github.com/VoMinhKhoii/Kallo/commit/9ffff202d6b7a98d238ec0d8f000d4c969606271))
* **portion:** address review — tier mismatch, needle contrast, count guard ([a796662](https://github.com/VoMinhKhoii/Kallo/commit/a796662841a98fcb05877ad74fefefe5c34bc176))
* **portion:** grill fixes — reachable sheets, operable sliders, exact counts ([b97402c](https://github.com/VoMinhKhoii/Kallo/commit/b97402c18b0a178c38c1ce421745e11c4776b123))
* **portion:** resolve a container word Call 1 put on the ingredient ([e3613e5](https://github.com/VoMinhKhoii/Kallo/commit/e3613e598f597cf532cfb38ce83754fdc0ea1748))
* **portion:** restore the missing vessel silhouettes and fix the ruler's spacing ([2b6b308](https://github.com/VoMinhKhoii/Kallo/commit/2b6b308b34e3b9d3f8e417d047b1ccc360a54254))
* **portion:** ship the 27 vessel silhouettes that were deleted, not converted ([a3611c9](https://github.com/VoMinhKhoii/Kallo/commit/a3611c9b3f112beb1bd2606765204899baa886ee))
* **portion:** stop the ruler silhouettes overlapping and clipping ([075f10d](https://github.com/VoMinhKhoii/Kallo/commit/075f10d0533431aa9965af935fc9c0b29aef6177))
* **portion:** unify the container branch onto the tape ruler ([9480153](https://github.com/VoMinhKhoii/Kallo/commit/94801531701048ff642ff84fc14ed6a1cb49d869))
* **portion:** unify the two unit-token tables, and fold Vietnamese diacritics ([0c8a7f0](https://github.com/VoMinhKhoii/Kallo/commit/0c8a7f08470eef54af84343668b63ce1a268b816))
* **portion:** unify vessel validation across web and mobile ([cfe57ca](https://github.com/VoMinhKhoii/Kallo/commit/cfe57cae9852a4a5caa89f552477664be28a48b5))
* **relog:** bound the relog surfaces and close the remaining data-loss edges ([3d2f764](https://github.com/VoMinhKhoii/Kallo/commit/3d2f7644fef2b68cc958de76ba12d4553c5ffb5c))
* **relog:** clear only what was submitted, and keep one attempt id per selection ([02872e9](https://github.com/VoMinhKhoii/Kallo/commit/02872e9af0442f9b3c1592ef2669dd8d106e242e))
* **relog:** close the phantom token, the retry drift and two clipped cells ([8c36046](https://github.com/VoMinhKhoii/Kallo/commit/8c360464a19d6afa44977b25aa1b11f2c6b5893c))
* **relog:** guard both clients at one boundary, and order mentions where it matters ([0a49fd6](https://github.com/VoMinhKhoii/Kallo/commit/0a49fd68b932554f624a015a6853abba7d4f65ea))
* run both Gemini-calling CI jobs on Vertex, not free-tier keys ([58a3b05](https://github.com/VoMinhKhoii/Kallo/commit/58a3b0568a1fc6dbb766f9f13fc9883e0901bb3d))
* **shell:** stop page scrollers from lifting the whole app ([8c8d89f](https://github.com/VoMinhKhoii/Kallo/commit/8c8d89f08ffb0d2f194e8eb85b5f8a9f8a22a82e))
* **shell:** stop page scrollers from lifting the whole app ([b4091ee](https://github.com/VoMinhKhoii/Kallo/commit/b4091eebc15185403fb79a83c22307076c3bacef))
* **test:** read fatG off IngredientLlmNutrition directly ([1f7da90](https://github.com/VoMinhKhoii/Kallo/commit/1f7da9058e9ea3bec8abe853a00eb6f930728716))
* **test:** stop vitest globbing into .claude worktrees ([0476a00](https://github.com/VoMinhKhoii/Kallo/commit/0476a00c7fe62a1727a1bd761f4ae73dc6aee86a))
* **translate:** address CodeRabbit — key-range drift, cache fallback order ([dea8790](https://github.com/VoMinhKhoii/Kallo/commit/dea87903a295caf97ccb5ceb2de56c95d902ce93))
* **translate:** NULL embeddings in phase 3 so interrupted runs self-heal ([424b1a1](https://github.com/VoMinhKhoii/Kallo/commit/424b1a1f6d984509a48ac084e016c9c666791fde))
* **translate:** release loanword rows from the untranslated predicate ([33f42c8](https://github.com/VoMinhKhoii/Kallo/commit/33f42c8b8b70bd5ba6624e8ded9737bad169c4cf))
* **translate:** run the USDA pipeline on Vertex, not a free-tier key ([cde0e80](https://github.com/VoMinhKhoii/Kallo/commit/cde0e800b4fcbcc7e9a461fd110836ee0beebbd8))
* **translate:** terminate loanwords Gemini refuses to alias ([c7fa839](https://github.com/VoMinhKhoii/Kallo/commit/c7fa83924fdb385f8df0c1bbac6c218eba56805a))
* **translate:** type the NULL name_alt so all-null VALUES chunks stay text[] ([7a7ea56](https://github.com/VoMinhKhoii/Kallo/commit/7a7ea5699006d68d70d8789132ba2d7b84b2fc42))
* **waitlist:** close three concurrency/retry gaps found in review ([751c52b](https://github.com/VoMinhKhoii/Kallo/commit/751c52b78a37923f046b6415b1fe30cf4f1e19d6))


### Performance

* **rate-limit:** bump the three windows in one statement, not three ([e6e9467](https://github.com/VoMinhKhoii/Kallo/commit/e6e9467de8bd97184555b67d4a027f4c1a7b766b))


### Refactor

* **ai:** one supreme basis rule; retire the per-food yield table ([f442e2a](https://github.com/VoMinhKhoii/Kallo/commit/f442e2a76cb3657077391d0b1f1239ae5da0446d))
* **email,landing:** address review findings + brand the emails ([aaf8198](https://github.com/VoMinhKhoii/Kallo/commit/aaf8198ad8faf6f4d584ff00004874554a786922))
* **hero-lab:** drop the dead scroll-warm tone ([5011925](https://github.com/VoMinhKhoii/Kallo/commit/50119252120670595db9b002fd0ca72a0e79a651))
* **hero-lab:** let the tone map own the espresso ground ([01b164d](https://github.com/VoMinhKhoii/Kallo/commit/01b164d20d2ea04df83999a780f790b29493874e))
* **hero-lab:** split the meal card at its details seam ([3c85070](https://github.com/VoMinhKhoii/Kallo/commit/3c85070c381d89a36801d2a29285323e4a005194))
* **landing:** delete the v3 globe lab and its three.js dependency ([ba0d111](https://github.com/VoMinhKhoii/Kallo/commit/ba0d111308dc0d8bad119554a2b0283dd315ed5e))
* **logging:** split meal_entry into one widget per file ([18f1822](https://github.com/VoMinhKhoii/Kallo/commit/18f182298f110de94e7a9fad3f737ade8ca10af7))
* **portion:** drop the pass-through piece layer, nest the ruler ([95a21cb](https://github.com/VoMinhKhoii/Kallo/commit/95a21cb7ef40c6e79a8fb4a73752109752d92ca9))
* **portion:** lift the picker flow out of the meal entry card ([e47dcbb](https://github.com/VoMinhKhoii/Kallo/commit/e47dcbb495edf1f2468014bcdbb246e83ce95a72))
* **portion:** one ruler control for both vessel families ([1106b1b](https://github.com/VoMinhKhoii/Kallo/commit/1106b1b2b0b2e7f272468d7ae04c5291aae09166))


### Documentation

* **en:** use English examples in the English pages ([15dd390](https://github.com/VoMinhKhoii/Kallo/commit/15dd390e422e66008622c45d02681486d332b5c2))
* **legal:** add the jurisdictional sections the policy was missing ([24a6ead](https://github.com/VoMinhKhoii/Kallo/commit/24a6ead5b1ed6a5301d80a6f9ba2889bbee1fe44))
* **legal:** correct data residency to Singapore, not Bangkok ([3408262](https://github.com/VoMinhKhoii/Kallo/commit/3408262b70e1c373c0a5cdf66b4ce2374f9d2e01))
* **legal:** cut the commentary about our own writing ([9b4f224](https://github.com/VoMinhKhoii/Kallo/commit/9b4f224ec3415ab3635c3c7b1c7fdb092f84cf2d))
* **legal:** disclose what Vertex AI does with meal text ([f49aa7b](https://github.com/VoMinhKhoii/Kallo/commit/f49aa7b0478f4e7d83b34162c9c37c40ab6cbdcc))
* **legal:** fill the controller identity and address ([73aba27](https://github.com/VoMinhKhoii/Kallo/commit/73aba277efcbd76dc3052f99d6f8849b53dab6b3))
* **legal:** rewrite the Vietnamese privacy policy as Vietnamese ([ebb34c4](https://github.com/VoMinhKhoii/Kallo/commit/ebb34c4f445ad4a0f6e92088bbf0a407d1867fc6))
* **legal:** say country is self-declared, not device location ([ac884c1](https://github.com/VoMinhKhoii/Kallo/commit/ac884c1359768c88c3be40e0b8475c9f75131159))
* **legal:** set governing law to Vietnam, venue to Ho Chi Minh City ([e0945f5](https://github.com/VoMinhKhoii/Kallo/commit/e0945f5185d080a7d23bb49ee7c8b085434e6941))
* **legal:** stop claiming a backup rotation we don't have ([4634bd4](https://github.com/VoMinhKhoii/Kallo/commit/4634bd49b42ed6ce9184ac16cb27f8f6c434e069))
* **tracking:** rewrite the nutrition page from the code ([637a794](https://github.com/VoMinhKhoii/Kallo/commit/637a794c310eeaa1509b1700b14b93cd408b4669))

## [1.9.0](https://github.com/VoMinhKhoii/Kallo/compare/v1.8.0...v1.9.0) (2026-07-29)


### Features

* **circle:** port Threads-style Circle redesign to Flutter ([2e6943d](https://github.com/VoMinhKhoii/Kallo/commit/2e6943d998dac6586e90ac3ba8aa4af4b0afee9b))
* **circle:** port Threads-style Circle redesign to Flutter ([d2af244](https://github.com/VoMinhKhoii/Kallo/commit/d2af244ce407326cc3541fb6563c9fad46e0ce0c))
* **dashboard,logging:** open a real composer sheet from the FAB, and actually log it ([25f1ff1](https://github.com/VoMinhKhoii/Kallo/commit/25f1ff1cb59035d36909523c8c42fa307d659bdd))
* **dashboard:** supersede on retry; split auto-save into its own hook ([46bbfd2](https://github.com/VoMinhKhoii/Kallo/commit/46bbfd275fd660c8b99e248d2d7e05268d66d99c))
* **design:** neutral Circle palette app-wide — new canvas, ink, hairlines; no gold text ([56bc770](https://github.com/VoMinhKhoii/Kallo/commit/56bc7708fd83f59147c09b4008e49816a63043fc))
* **design:** neutral Circle palette app-wide — no gold text, new canvas ([153010a](https://github.com/VoMinhKhoii/Kallo/commit/153010ab3718a01aa9d7ff4904fe2a80006a47d8))
* harden billing and subscriptions ([2d971db](https://github.com/VoMinhKhoii/Kallo/commit/2d971db35b5656ebdca89ad7de2715aded05ee63))
* harden billing and subscriptions ([7384732](https://github.com/VoMinhKhoii/Kallo/commit/7384732cdee9c97303768bc1c164db1bdd597ad8))
* **identity:** editable display name + avatar photo upload (web + Flutter) ([2b922f0](https://github.com/VoMinhKhoii/Kallo/commit/2b922f0c4aa6694a39bf6cde0be5fa766380b80c))
* **identity:** rename with handle cascade + avatar photo upload, reconciled onto threads redesign ([0a667db](https://github.com/VoMinhKhoii/Kallo/commit/0a667db1d6908b750cb88a24a207b93f14afa9f6))
* **logging:** confirm before removing a meal (web + mobile) ([cdd4bc9](https://github.com/VoMinhKhoii/Kallo/commit/cdd4bc939aec9b1eb9ba2536f1337d2ac5e95346))
* **logging:** float the composer over the feed on mobile ([afb2c0c](https://github.com/VoMinhKhoii/Kallo/commit/afb2c0c5771cdbcc3e677de81e6b8942760cb799))
* **logging:** give the quick-log sheet the composer's mode selector ([bdd9c9a](https://github.com/VoMinhKhoii/Kallo/commit/bdd9c9aa4ae0c8041e00649aafbe04ab3289b26d))
* **logging:** icon action strips, auto-share opt-out, and feed polish ([372bc48](https://github.com/VoMinhKhoii/Kallo/commit/372bc48fc1de98f7de9c249cf6b21088d659f1d2))
* **logging:** inline the under-logged notice, rebuild the empty state, fix keyboard dismissal ([e10ac27](https://github.com/VoMinhKhoii/Kallo/commit/e10ac27cc8137c3a174e3ecb3bb678a3301ec599))
* **logging:** meal-card actions as icon strip beneath the card (web) ([cdb78c8](https://github.com/VoMinhKhoii/Kallo/commit/cdb78c8b0997651d54d7134f0d52dde8407efc33))
* **logging:** remove the precise-clarify ask-back UX on web and mobile ([cd39e94](https://github.com/VoMinhKhoii/Kallo/commit/cd39e94a40d7c06f38054c6e1e0cd169126e4692))
* **logging:** remove the precise-clarify ask-back UX on web and mobile ([3b9739e](https://github.com/VoMinhKhoii/Kallo/commit/3b9739ed62566da86f4926744a4d59d31ed1a52c))
* **logging:** render the precise-clarify question on web ([97aef68](https://github.com/VoMinhKhoii/Kallo/commit/97aef68c267da0eefcdf6ea7ce9a05a3e7f86442))
* **logging:** show the time on unsaved meals too ([5922358](https://github.com/VoMinhKhoii/Kallo/commit/592235847efbe1f8cb166b72217a7586fd4d56ed))
* **logging:** success toast when toggling circle share ([1cfe194](https://github.com/VoMinhKhoii/Kallo/commit/1cfe19476221b977313f201db0dd03faeabe5ef2))
* **logging:** supersede pending analyses via attempt_id upsert ([9169024](https://github.com/VoMinhKhoii/Kallo/commit/91690249e03e3d3d0095f4dbd8a5677f97c50353))
* **mobile:** 'Log again' on the meal action strip; correct the edit-amounts glyph ([5ef9573](https://github.com/VoMinhKhoii/Kallo/commit/5ef95738065bae8c7fed6e367425329c31c811d6))
* **mobile:** auto-share-to-circle toggle in settings ([559e98f](https://github.com/VoMinhKhoii/Kallo/commit/559e98f59bd1948cbf2e40525b6afa4ebcd69f80))
* **mobile:** edit amounts on saved meals; PATCH /api/v1/meals route ([a6dd82b](https://github.com/VoMinhKhoii/Kallo/commit/a6dd82b56538f1630d0ecab40b2221e84d5ec526))
* **mobile:** logging/settings/circle polish parity with web ([0216dc1](https://github.com/VoMinhKhoii/Kallo/commit/0216dc15cf1bbb01a794c554270d12e19b6ac77f))
* **mobile:** meal-card actions as icon row beneath the card ([9edf544](https://github.com/VoMinhKhoii/Kallo/commit/9edf5449efb83be9022b369f90a39b1e80b3bbd1))
* **mobile:** pipeline v2 client parity — clarify, attemptId supersede, inactivity watchdog ([e9d676d](https://github.com/VoMinhKhoii/Kallo/commit/e9d676d9af09d85bbb27a1720ba6b9957de83d48))
* **mobile:** port recent web UI/UX + pipeline v2 parity to Flutter ([5e2459a](https://github.com/VoMinhKhoii/Kallo/commit/5e2459a9429ee61f5d255be0ab8ead863129ae70))
* **mobile:** roll the calm type + density system across the app ([aa92183](https://github.com/VoMinhKhoii/Kallo/commit/aa9218340871c3d3b7b3d35cbcbc047b930313eb))
* **nutrition:** mirror mobile dominant card on web; unify skeleton loading across platforms ([e55e71e](https://github.com/VoMinhKhoii/Kallo/commit/e55e71ef173633779da2cfca9ed2c25ec1b8ef5a))
* **nutrition:** mirror mobile dominant card; unify skeletons ([0178291](https://github.com/VoMinhKhoii/Kallo/commit/01782918e038aeb996f35a6ac7c49613622c9827))
* **pipeline:** AI meal-pipeline overhaul — grounding architecture, golden-set eval, latency/accuracy fixes (phases 0-6) ([4184cd7](https://github.com/VoMinhKhoii/Kallo/commit/4184cd79834c0f17439aaf7528c5783e6dd53281))
* **portion:** piece-family vessels + integrated ruler picker ([3081c0b](https://github.com/VoMinhKhoii/Kallo/commit/3081c0bc3537959d7625214ddceb4e66a6b09794))
* **portion:** poultry piece family + DB food-group classification ([95dc8b2](https://github.com/VoMinhKhoii/Kallo/commit/95dc8b2d0b7715113a303debac2daf14b0d7c99f))
* **portion:** staging-card portion picker with ruler slider ([74f262e](https://github.com/VoMinhKhoii/Kallo/commit/74f262e45a2ed144ee4919cf9a9b99535402770f))
* **portion:** surface vessel to client + deterministic tier rescale ([59357ff](https://github.com/VoMinhKhoii/Kallo/commit/59357ff567beae54453e0df8515dee8547bfe47e))
* **portion:** vessel envelope threading + Call-2 prompt consolidation ([ee46bce](https://github.com/VoMinhKhoii/Kallo/commit/ee46bceda76be20931f051f33c7e8ff10ff7beef))
* **portion:** vessel-envelope data layer + Call-1 vessel extraction ([da1dc1a](https://github.com/VoMinhKhoii/Kallo/commit/da1dc1a1ddb3da4c069646b0f5aaed85fa555a93))
* **portion:** visual portion-reference system — vessel envelopes, assumption line, ruler-slider picker ([2338081](https://github.com/VoMinhKhoii/Kallo/commit/2338081680eb5883fa0933f607c3fb26c232c83b))
* **settings:** add list-row primitives, 4-anchor nav, i18n keys (phase A) ([2945dba](https://github.com/VoMinhKhoii/Kallo/commit/2945dbab8784e0968daa38da8fd1cc270f65bb0f))
* **settings:** auto-share-to-circle toggle on web + sharing API ([52650e4](https://github.com/VoMinhKhoii/Kallo/commit/52650e4fae2c2eadf8fc188cac4fbfdbe3c23837))
* **settings:** rebuild panels as grouped list-rows; split over-limit files (phases B-D) ([6ff9983](https://github.com/VoMinhKhoii/Kallo/commit/6ff9983a7e68145650303e90a0de4a377c91baf7))
* **settings:** restructure Threads-style, add a scroll separator, move sign out ([95cad41](https://github.com/VoMinhKhoii/Kallo/commit/95cad41edf9becaac783f9ca9cfe720326903a28))
* **sharing:** profile-level auto-share-to-circle opt-out (server side) ([9f07a9e](https://github.com/VoMinhKhoii/Kallo/commit/9f07a9ef24331840faa93e35e93fd2dad78825da))
* **shell:** put the scroll separator on every page, port the onboarding nudge ([db8961a](https://github.com/VoMinhKhoii/Kallo/commit/db8961adc2af4799eb35a38f332ae448edce674d))


### Bug Fixes

* **account:** harden deletion retries ([374736a](https://github.com/VoMinhKhoii/Kallo/commit/374736a72ab0f84334d774b3aeb4c389a3131b09))
* address CodeRabbit review — in-tx preference read, action validation, a11y ([43bda36](https://github.com/VoMinhKhoii/Kallo/commit/43bda36df022ab7855a7c76299b5f4860f40ecdb))
* address CodeRabbit review — retrieval resilience, streaming identity, resolver mass-units, fast-path gate, eval scoring, migrations ([0580b02](https://github.com/VoMinhKhoii/Kallo/commit/0580b025d3b27e39200fe6384ce931c724baac68))
* address CodeRabbit review comments ([0e08872](https://github.com/VoMinhKhoii/Kallo/commit/0e0887254fc798af27c82a29f41b96f68a157b95))
* address the code-quality review — one real bug, three latent, two duplications ([07e621d](https://github.com/VoMinhKhoii/Kallo/commit/07e621d67fa0ef1052cb1a1243deef43d2e79f73))
* **ai:** gate carb-staple items with implausible ~0g carbs; add bánh ướt food row ([9c62456](https://github.com/VoMinhKhoii/Kallo/commit/9c6245633932b6062ab4c65e93ea5912f7eace51))
* **analyze-meal:** stop web pipeline hanging on "Putting it all together…" ([73f9224](https://github.com/VoMinhKhoii/Kallo/commit/73f9224aedfb2fdb59726475106491199429fd80))
* **analyze-meal:** stop web pipeline hanging on "Putting it all together…" ([9ec9506](https://github.com/VoMinhKhoii/Kallo/commit/9ec9506863539c19b0e6c58504d8e35663205cde))
* **billing:** bind non-authoritative reconcile to the caller's customer ([0c84b3a](https://github.com/VoMinhKhoii/Kallo/commit/0c84b3a204720f3b33a05646955569af3cf2833d))
* **billing:** bound entitlement polling ([ce606a5](https://github.com/VoMinhKhoii/Kallo/commit/ce606a59760417eeebb7c33e221a034ae48f9349))
* **billing:** harden entitlement reconciliation ordering ([d7d6c1a](https://github.com/VoMinhKhoii/Kallo/commit/d7d6c1a97649b13d28dde053df29a6cf33dfeffb))
* **billing:** iOS payments hardening — paywall reconcile resilience + webhook Date-serialization fix ([4e84663](https://github.com/VoMinhKhoii/Kallo/commit/4e84663f18236bb7969320dcc6c1f559f2a7be81))
* **billing:** isolate paywall operation locks ([0ca98e9](https://github.com/VoMinhKhoii/Kallo/commit/0ca98e9fa2aef2bbefdfc74b0102106d1dfa9446))
* **billing:** reconcile masked RevenueCat grants ([cf6e3aa](https://github.com/VoMinhKhoii/Kallo/commit/cf6e3aae57b80f43019ad7f886d45f567f508d03))
* **billing:** reconcile stale entitlements on launch ([5bf781f](https://github.com/VoMinhKhoii/Kallo/commit/5bf781f9f8220bb1b66d9b2a9bf7b751f359f14e))
* **billing:** reconcile stale entitlements on launch ([2ba8563](https://github.com/VoMinhKhoii/Kallo/commit/2ba85638e354aedf6a6b5422f5960d7eb0d74e18))
* **billing:** serialize Date in raw sql for webhook reconciliation ([212c982](https://github.com/VoMinhKhoii/Kallo/commit/212c982de80495c195d7fea88eb259ad995755bb))
* **billing:** stabilize paywall lifecycle ([73f57f9](https://github.com/VoMinhKhoii/Kallo/commit/73f57f907388cc71308d6304e6823d7d5a3b7149))
* **billing:** stabilize paywall lifecycle ([faa0030](https://github.com/VoMinhKhoii/Kallo/commit/faa0030fe95948bcc8b502dd44544fd655d62885))
* **circle:** address CodeRabbit review on the Flutter port ([490b7fd](https://github.com/VoMinhKhoii/Kallo/commit/490b7fdcbfc101f48b0fd1a8761ea466a1e62924))
* **circle:** shared links use the public web origin, not the API host ([01e5b2f](https://github.com/VoMinhKhoii/Kallo/commit/01e5b2f608d8e5ec1c9098ba47565369cd03c9ab))
* **dashboard,logging:** Vietnamese heatmap labels, macro columns, equal legend ([90c8496](https://github.com/VoMinhKhoii/Kallo/commit/90c8496e71cf3d9c7c588d7b3d1bd1e7352ea10a))
* **dashboard:** give the weight chart headroom and real dates, loosen the heatmap bands ([367b3e5](https://github.com/VoMinhKhoii/Kallo/commit/367b3e515bd7433f2204277a095001ff849bd84a))
* **dashboard:** make auto-save failure recoverable ([ff7d6f2](https://github.com/VoMinhKhoii/Kallo/commit/ff7d6f262cd02bf5b5086a16b9c27771e056abdf))
* **dashboard:** make the adherence bands asymmetric and the legend discrete ([48e0431](https://github.com/VoMinhKhoii/Kallo/commit/48e04317471ca9bf9dfb1d965c0e4848c0c3f8c0))
* **dashboard:** surface precise clarify in quick-log; keep refine's timeline anchor through clarify ([17e4db6](https://github.com/VoMinhKhoii/Kallo/commit/17e4db6255246305ef145f2ca2ce6c8baa097f63))
* **db:** insert banh uot row via source_id FK, not dropped source column ([2ab0f8a](https://github.com/VoMinhKhoii/Kallo/commit/2ab0f8a90eebb07e9511586f0be443bc9c1c8475))
* **db:** re-timestamp banh uot migration after main's billing migrations ([ff1ea3d](https://github.com/VoMinhKhoii/Kallo/commit/ff1ea3db13b103a7bb01e65e88055085c70c53a7))
* **db:** re-timestamp banh uot migration to sort after main ([abc48c2](https://github.com/VoMinhKhoii/Kallo/commit/abc48c27dc612ab8de82af9fdc00421088732891))
* **design:** restore warm beige hover/select washes; whiten tinted cards ([b9d3430](https://github.com/VoMinhKhoii/Kallo/commit/b9d3430ed165f5928c11333a39fa825d82bca8cc))
* **design:** restore warm beige hover/select washes; whiten tinted cards ([49d3359](https://github.com/VoMinhKhoii/Kallo/commit/49d335913f02aa50de79ad5503474d6659b4ae27))
* **design:** whiten input bars and surface-tinted controls ([8874d9a](https://github.com/VoMinhKhoii/Kallo/commit/8874d9aa4d82d1dfc3ad4d16d49dc76b763464b9))
* **feedback:** collapse the nested card, share the logging Save button ([0209cff](https://github.com/VoMinhKhoii/Kallo/commit/0209cff81811651c92f92186cdab3a6f8ab36330))
* **identity:** address CodeRabbit review comments ([06ff4ec](https://github.com/VoMinhKhoii/Kallo/commit/06ff4ecd9a0d25e0502b85672333c2beaefc2db1))
* **identity:** address codex adversarial findings ([1527ac4](https://github.com/VoMinhKhoii/Kallo/commit/1527ac4d7542a356af9df294346f7d3fe9cea13d))
* **identity:** enforce avatar size/MIME caps at the storage bucket level ([c4574c3](https://github.com/VoMinhKhoii/Kallo/commit/c4574c3c085ec1aafcb1f560fa93ab56efe2d34e))
* **identity:** tighten avatars bucket size cap to 500 KB ([6fb416d](https://github.com/VoMinhKhoii/Kallo/commit/6fb416dbcaeea6ff86289ed61dbc6c154417319c))
* **logging,circle:** stop orphan pending-analysis duplicates; hide time for backfilled circle meals ([658fc04](https://github.com/VoMinhKhoii/Kallo/commit/658fc04100d24f12f55a6d2f41b2bf68e792f66b))
* **logging,circle:** stop orphan pending-analysis duplicates; hide time for backfilled circle meals ([#218](https://github.com/VoMinhKhoii/Kallo/issues/218)) ([2139120](https://github.com/VoMinhKhoii/Kallo/commit/2139120445072f8ec7d8c996758524a9da077aa9))
* **logging,dashboard,settings,circle:** six follow-ups from device review ([cc9956f](https://github.com/VoMinhKhoii/Kallo/commit/cc9956f5558f4d449eaf977c251bc82666c6553c))
* **logging:** add missing remove-confirm i18n keys ([fbbb536](https://github.com/VoMinhKhoii/Kallo/commit/fbbb53683ac815c9c9682eb62aa4f69020ed1426))
* **logging:** calorie ring stays truthful across every save & delete path ([f74b785](https://github.com/VoMinhKhoii/Kallo/commit/f74b7855ecc64674c374589b58021c2f457822cf))
* **logging:** don't let composer state outlive the account that wrote it ([859ae2f](https://github.com/VoMinhKhoii/Kallo/commit/859ae2fe299aaa3eab09df4bbde20dee7d612d3a))
* **logging:** don't let composer state outlive the account that wrote it ([a24a01a](https://github.com/VoMinhKhoii/Kallo/commit/a24a01a13df67707ed6b39954a6f650891dee960))
* **logging:** heal both rings when a dashboard quick-save is undone ([ae45412](https://github.com/VoMinhKhoii/Kallo/commit/ae45412efe15264c1bdeb90512ed25c60c44ee14))
* **logging:** heal calorie ring when a save races the day's initial fetch ([84517ce](https://github.com/VoMinhKhoii/Kallo/commit/84517cea615223bed61daa3de702b99ae35674f2))
* **logging:** heal the logging ring when a meal delete fails ([76a5577](https://github.com/VoMinhKhoii/Kallo/commit/76a5577cd0832bb2eeb7f31a73e63d43e33476da))
* **logging:** keep the composer dock a solid surface ([42a06d1](https://github.com/VoMinhKhoii/Kallo/commit/42a06d1675a3ea0317c14751733776cff1c0ed28))
* **logging:** live totals while editing amounts, no collapse flicker, visible steppers ([e9185ae](https://github.com/VoMinhKhoii/Kallo/commit/e9185ae887271ba280a59fa9fd6246495b26f6c0))
* **logging:** make the under-logged note an inset card with a dismiss ([19c876f](https://github.com/VoMinhKhoii/Kallo/commit/19c876f21b705e7b32052d7e9b236bce01008414))
* **logging:** re-arm the daily-meals heal over stale in-flight refetches ([725ba3d](https://github.com/VoMinhKhoii/Kallo/commit/725ba3dd8121913464019b9f96882f59af934a04))
* **logging:** re-arm the day heal when a second save cancels the first's refetch ([464dcbd](https://github.com/VoMinhKhoii/Kallo/commit/464dcbdbbfe8071e82f09d4190ef03e6fb4c1ad2))
* **logging:** re-measure the composer dock when it grows under the thumb ([ff9d76d](https://github.com/VoMinhKhoii/Kallo/commit/ff9d76d9deb998c8048d49a7a8abe39b68e2f059))
* **logging:** restore the ring label's casing, size it, and edge the chevrons ([d90e8a6](https://github.com/VoMinhKhoii/Kallo/commit/d90e8a6ba40633cdde61c60614a958c8dadc123a))
* **logging:** swap edit states in place — no overlapping animations ([47b1758](https://github.com/VoMinhKhoii/Kallo/commit/47b1758d6cea4b10a2433438a9a4ac2686006a9e))
* **logging:** two latent bugs the feed_area split surfaced ([7db4136](https://github.com/VoMinhKhoii/Kallo/commit/7db4136b090305aac7ea04f83b4307c00bdf51c6))
* make billing CI portable ([ca7707b](https://github.com/VoMinhKhoii/Kallo/commit/ca7707b98fdf5954f9ebff55df7ac6745305449c))
* **migrations:** consolidate pipeline columns into one drizzle-owned migration timestamped after main's applied set ([158e9b5](https://github.com/VoMinhKhoii/Kallo/commit/158e9b5b5042c8b0185d32c9c90a56c8876ee3fc))
* **migrations:** consolidate pipeline columns into one drizzle-owned migration with a post-main timestamp ([6f3819e](https://github.com/VoMinhKhoii/Kallo/commit/6f3819e073c0166bfa7da1c7cb4f0d5aabb575b2))
* **mobile:** cap Dynamic Type at 1.3x and tighten body/meta leading ([d24f938](https://github.com/VoMinhKhoii/Kallo/commit/d24f9384276341447f42cec37f7a0b702f48b534))
* **mobile:** finish Kallo copy migration ([499db7b](https://github.com/VoMinhKhoii/Kallo/commit/499db7bb2290eb84ae5f71f5426383248de91d36))
* **mobile:** grill-pass fixes — visible weight-field fill, centered brand marks, explicit retryable reset ([e27ddf4](https://github.com/VoMinhKhoii/Kallo/commit/e27ddf4a192460e36583a4dbcf6a8e28ce46b60b))
* **mobile:** refresh the dashboard ring on circle-originated meal logs ([fc18680](https://github.com/VoMinhKhoii/Kallo/commit/fc186806f3cb178d5a1a5f13d4ec7c4838238a07))
* **mobile:** restore toggled semantics on the circle-share icon ([0f285c0](https://github.com/VoMinhKhoii/Kallo/commit/0f285c0805f5e2de774bddf7d43f1100daa59731))
* **mobile:** sheet polish — warm chip fills on white sheets, header ellipsis, country title, DRY openers ([0722727](https://github.com/VoMinhKhoii/Kallo/commit/07227273c6fbb53657ff7374912b39a63dc9742f))
* **nutrition:** one kind of label in the range toggle, in both languages ([ef4991f](https://github.com/VoMinhKhoii/Kallo/commit/ef4991f76c66f852bf545fd95e8ed3d017847cdf))
* **onboarding:** drop the language monogram and the duplicated body-metrics copy ([97a9c9f](https://github.com/VoMinhKhoii/Kallo/commit/97a9c9f17bad2868ee7de574a92f38bac967793a))
* **paywall:** harden entitlement reconcile against races and transient failures ([a102221](https://github.com/VoMinhKhoii/Kallo/commit/a10222168a42a7e28cf1d676332ae9a00499c5e5))
* **pipeline:** close DEV-91 — v2 budget accounting, honest anomaly actions, chunk-failure retry path, dead-code sweep ([503d563](https://github.com/VoMinhKhoii/Kallo/commit/503d563a164952cc33a992c624987e3f941e7341))
* **pipeline:** route clarify before empty_nutrition; put prompt rules in the variants that actually run; anchor noncaloric patterns ([df19d43](https://github.com/VoMinhKhoii/Kallo/commit/df19d43e0aafcbee20c290b5495cad1a68fe7ad0))
* **pipeline:** zero-count inputs clarify instead of inventing a serving; pass quantity evidence to Call 2 ([b2cde06](https://github.com/VoMinhKhoii/Kallo/commit/b2cde0628a474094e2cf793b0470fd40b5cba50e))
* **portion:** FAO 'Meat and meat products' bucket buried poultry kind ([9f239fb](https://github.com/VoMinhKhoii/Kallo/commit/9f239fb479f7fd4727df49a4544bb8eced45061d))
* **portion:** gate picker behind confirm and use semantic color tokens ([074dae7](https://github.com/VoMinhKhoii/Kallo/commit/074dae73677ade6dee8998c68669ed9ab67024a4))
* **portion:** review-gauntlet fixes — commit-what-you-preview, envelope consolidation, classification guards ([56fdbc8](https://github.com/VoMinhKhoii/Kallo/commit/56fdbc8718c8e3afb8d9e4028805a5eb79b81600))
* **portion:** ruler glyphs ignored cbrt sizing (w-auto overrode width attr) ([261d761](https://github.com/VoMinhKhoii/Kallo/commit/261d7612d3cd5b2a1ec35a188fad9035d612af20))
* **portion:** thermo-review UI fixes — claim/commit parity, ESM cycle, keyboard step ([0957959](https://github.com/VoMinhKhoii/Kallo/commit/095795978ec360315c65ff2101130f42e57ef455))
* **settings,shell:** one bar that only re-titles, one 12px inset, drawer identity out ([e33cb6e](https://github.com/VoMinhKhoii/Kallo/commit/e33cb6ed85efe09670ff9c0060a19a4bcd0d08f6))
* **settings:** address CodeRabbit review — sign-out error key, a11y label, target clamp, rename logging ([40f859b](https://github.com/VoMinhKhoii/Kallo/commit/40f859be119f752e65a20ed627a4adce3b5dc889))
* **settings:** scroll-spy in inner scroll container; brand marks on linked accounts ([fdd775f](https://github.com/VoMinhKhoii/Kallo/commit/fdd775fbf5a5adc7461d470dfa26e52caf5ddb44))
* **sharing:** lock the profile row while reading the auto-share preference ([485c8e6](https://github.com/VoMinhKhoii/Kallo/commit/485c8e61e852c6930d9cebe55930d1d4867fbf7e))
* **shell:** pin sidebars against overscroll and scroll chaining ([65c2cf4](https://github.com/VoMinhKhoii/Kallo/commit/65c2cf425f04648c89c4ab2aa39ddbe56ad5393f))


### Performance

* **identity:** re-encode avatar uploads to 512px WebP server-side ([e7d7967](https://github.com/VoMinhKhoii/Kallo/commit/e7d79670762ac9f9bc4197c5548a4bf99d4e28d4))


### Refactor

* **analyze:** extract pending-analysis upsert; keep files under the size ratchet ([de4c570](https://github.com/VoMinhKhoii/Kallo/commit/de4c5703f5c485f4405cf2727255bc1f3238f22a))
* **circle,shell:** trim the Circle header, make the add menu native, match web's nav selection ([e0311e6](https://github.com/VoMinhKhoii/Kallo/commit/e0311e6f4c62616a847a48d53d72bd6463077d6e))
* **circle:** drop dead heart ternary, type the unread feed param ([27b68ab](https://github.com/VoMinhKhoii/Kallo/commit/27b68ab38d37fcf196b596986f630b2cf62bf918))
* **circle:** unify avatar widgets on one tinted disc ([0b59fa6](https://github.com/VoMinhKhoii/Kallo/commit/0b59fa686fab81ac11a839840f8edb16c88e3f9a))
* **circle:** unify avatar widgets on one tinted disc ([9b0339e](https://github.com/VoMinhKhoii/Kallo/commit/9b0339ed34278a88de0fceb37881bae9dab6dad8))
* **circle:** use NhamTextStyles.sansMedium for avatar initial ([31fd73a](https://github.com/VoMinhKhoii/Kallo/commit/31fd73ad5e0a913d10304ab6ad8385f6c27293e5))
* **dashboard,settings:** close the gaps the consistency audit found ([2ce594c](https://github.com/VoMinhKhoii/Kallo/commit/2ce594c51891a9f288f6c7c2cb58476db315a154))
* **dashboard:** make attempt-id lifecycle self-contained ([3ce9195](https://github.com/VoMinhKhoii/Kallo/commit/3ce91955f7e6fd9cb01f5d4e6a1bfa26fb757cd5))
* **dashboard:** port to the calm type scale and one spacing rhythm ([db45354](https://github.com/VoMinhKhoii/Kallo/commit/db45354f9e23ed498340529bd1ca5024ee6daab7))
* **hooks:** move component-colocated hooks into hooks/ ([0313e7b](https://github.com/VoMinhKhoii/Kallo/commit/0313e7b064364ba1f0a34f8c7546668fad8f9a9c))
* **identity:** reuse useInvalidateIdentity in useSaveProfile ([e7c8cdc](https://github.com/VoMinhKhoii/Kallo/commit/e7c8cdcaa1d584f583b2154989edfdf83a214a78))
* **logging:** break feed_area apart ([8a9fc63](https://github.com/VoMinhKhoii/Kallo/commit/8a9fc63825587b969118fef3052bfc2d7620cc1f))
* **logging:** drop the composer dock's blur veil ([81f0e10](https://github.com/VoMinhKhoii/Kallo/commit/81f0e10610c663c5dcccd6d6ca46e742f7bd4650))
* **logging:** drop the dead pending-analysis attempt_id echo ([6fdb817](https://github.com/VoMinhKhoii/Kallo/commit/6fdb8177bafea9524e91db666578842f575a1670))
* **logging:** make the account-change reset testable, mirror the test path ([5dc305b](https://github.com/VoMinhKhoii/Kallo/commit/5dc305ba9d3e6d9734571c9ee83e59c699b68185))
* **pipeline:** thermo review — delete dead prompt variants, untrack eval JSONs, extract prepare-grounding, unify attempt-usage hooks ([20cb492](https://github.com/VoMinhKhoii/Kallo/commit/20cb492960905fa5025ef745bf041afb1e5bc953))
* **portion:** delete dead vessel code paths; ship assets as webp ([cd11138](https://github.com/VoMinhKhoii/Kallo/commit/cd111388a511fce918ba182f73fa0e25f329a898))
* **settings:** lean grouped list-row revamp of the web settings surface ([42b40b4](https://github.com/VoMinhKhoii/Kallo/commit/42b40b485b2c81015b3b019418919e74291a12e1))
* **settings:** polish pass — drop page header, scroll-spy nav, subsection-only dividers, inline rows ([f48ee80](https://github.com/VoMinhKhoii/Kallo/commit/f48ee808138eb30cdf4a97c82e7886cc4e84978e))
* **settings:** top-align inline row controls ([72baf7d](https://github.com/VoMinhKhoii/Kallo/commit/72baf7d014d3df124736becc04a56eee81a91cbd))
* **settings:** unify the surface — language dropdown, iconized option strips, token sweep ([fb6567b](https://github.com/VoMinhKhoii/Kallo/commit/fb6567bf2e9624b49dfe7d826006992046d97fc8))
* thermo-nuclear review cleanups — single boundaries, shared shapes ([ac732a9](https://github.com/VoMinhKhoii/Kallo/commit/ac732a9e49b0f1870dc09c70cf1005158f8775ba))
* thermo-review cleanups — single sources of truth, real seams, grouped folders ([4107a04](https://github.com/VoMinhKhoii/Kallo/commit/4107a04d8c7b132a0442c21b892e990524ec03df))


### Documentation

* **design:** gate the density rules on device validation, add a porting recipe ([6b68efe](https://github.com/VoMinhKhoii/Kallo/commit/6b68efed57425386a59f520f58b919bbaffb7766))
* **design:** mark the density system validated and record what shipped ([82028c1](https://github.com/VoMinhKhoii/Kallo/commit/82028c1c91f213fcde6c8ab463c8ada4fc8c66a0))
* **design:** put the two spacing sections next to each other ([f296286](https://github.com/VoMinhKhoii/Kallo/commit/f2962869be7095ea3222f289fd2498bf8e4f5706))
* **design:** reconcile the 12px default with the logging feed's 8px ([430d2b8](https://github.com/VoMinhKhoii/Kallo/commit/430d2b846313ced3ccfdbd257051bd6bb955b70f))
* **ttr:** add language identifiers to fenced code blocks ([eb31d70](https://github.com/VoMinhKhoii/Kallo/commit/eb31d70d54cb03f2ebc71e5c814d528c168242aa))
* **ttr:** add task-board doc and reusable task templates ([beb63be](https://github.com/VoMinhKhoii/Kallo/commit/beb63bec50dc54e25984738b3a1f8d3c67c001aa))
* **ttr:** AI cost breakdown task file (uploaded as DEV-85) ([5892cfc](https://github.com/VoMinhKhoii/Kallo/commit/5892cfca857cf76de385c383669e32f33ee6c3df))
* **ttr:** Phase 6 findings — eval report (DEV-86), data curation (DEV-87), accuracy backlog (DEV-88), local tooling fixes (DEV-89) ([0f7eef1](https://github.com/VoMinhKhoii/Kallo/commit/0f7eef15e47ea75a75407e13d0c123b5888c78a7))
* **ttr:** task-board doc and reusable task templates ([0c4d30f](https://github.com/VoMinhKhoii/Kallo/commit/0c4d30f9148cc62a763b6fa8e84ce75b9454f021))
* **ttr:** v2 pipeline architecture reference (uploaded as DEV-90) ([9b29bcb](https://github.com/VoMinhKhoii/Kallo/commit/9b29bcbf65024d32e14f08558871b3eafe011912))

## [1.8.0](https://github.com/VoMinhKhoii/Kallo/compare/v1.7.0...v1.8.0) (2026-07-18)


### Features

* **agents:** add project-local thermo-nuclear-code-quality-review skill ([a019b2d](https://github.com/VoMinhKhoii/Kallo/commit/a019b2d56bda4e299944caeb4bcccb244c4b755b))
* **brand:** add Kallo wordmark to web and mobile sidebars ([e753e90](https://github.com/VoMinhKhoii/Kallo/commit/e753e90dfedb307ab0d4b5c3e86d71706409360c))
* **brand:** approve segmented K mark and Kallo wordmark geometry ([d7943f0](https://github.com/VoMinhKhoii/Kallo/commit/d7943f05eae6e5668cca53ce4c232a1544996d23))
* **brand:** collapsed-rail K toggle morph and app-icon placements ([35a8ed3](https://github.com/VoMinhKhoii/Kallo/commit/35a8ed38894794e32b62d0ad1225fba6ac65bd72))
* **brand:** generate full Kallo asset library from approved mark ([70dbac6](https://github.com/VoMinhKhoii/Kallo/commit/70dbac6381140019a5744d3114241301e0bd7dc7))
* **brand:** Kallo identity — segmented K mark, wordmark, and full rollout ([997ea00](https://github.com/VoMinhKhoii/Kallo/commit/997ea005bbc3cf84393e8304f6ddeba1ef48b4c7))
* **brand:** rename user-facing surfaces to Kallo and wire the wordmark ([05a952d](https://github.com/VoMinhKhoii/Kallo/commit/05a952db96b6bd64b7b4b3aac59ad2ca3e11bd93))
* **brand:** wire Kallo icons into Flutter web target ([8447ecf](https://github.com/VoMinhKhoii/Kallo/commit/8447ecf0981ce09e295d3c54e4e2fcce7966b26a))
* **brand:** wire Kallo icons into web and mobile surfaces ([ef3a1e0](https://github.com/VoMinhKhoii/Kallo/commit/ef3a1e074defbffdadecca6e5bde71219338eb0e))
* **ci:** enforce 400/200 LOC file-size limits with a ratchet baseline ([bcc1932](https://github.com/VoMinhKhoii/Kallo/commit/bcc1932191ef5d051d511486e28dad8e16ea3eec))
* **circle:** friends unread highlight ([76f1f17](https://github.com/VoMinhKhoii/Kallo/commit/76f1f1777a2bdd3c247c86c2ebd865f6f02271da))
* **circle:** group timeline, reactions, and recipient-initiated copies ([835513b](https://github.com/VoMinhKhoii/Kallo/commit/835513bff1bb33040a19f5d3bb523c235d3d7099))
* **circle:** merge friends into one combined thread ([812827c](https://github.com/VoMinhKhoii/Kallo/commit/812827ced849fa3d228146d1128a9cb79665d785))
* **circle:** redesign /groups as a Threads-style centered feed ([4f44cd4](https://github.com/VoMinhKhoii/Kallo/commit/4f44cd45289f23e7e4e73d3d387200f821a53e46))
* **circle:** scrollable thread history + thread subtitles ([7f90411](https://github.com/VoMinhKhoii/Kallo/commit/7f90411f49fbe95239a258d31c6f3623e21cd7bb))
* **circle:** threads feed redesign, replies, group management, backend consolidation ([5debe0f](https://github.com/VoMinhKhoii/Kallo/commit/5debe0f0f4bf71ca68d67e0aaa094778dd33b5d0))
* **circle:** Threads-style Circle redesign — feed, replies, reactions, group management ([c554ec2](https://github.com/VoMinhKhoii/Kallo/commit/c554ec27a586c32e09ef3def826294b7e7231070))
* **circle:** unread highlight, mark-as-read, and recency sort for threads ([ba738f0](https://github.com/VoMinhKhoii/Kallo/commit/ba738f0ee1cf5d3facd0eb68132d6356e6094aaf))
* **social:** meal copy/split sharing + Circle chat groups ([27b9d7b](https://github.com/VoMinhKhoii/Kallo/commit/27b9d7b58f40250ae110e9e4b11336c5ce1ba710))
* **social:** share meals with friends via copy or split ([f41bffc](https://github.com/VoMinhKhoii/Kallo/commit/f41bffc865e78a2c30d27183bd73d58f96307968))
* **ui:** add EmptyState foundation component; adopt in Circle feed ([870a66f](https://github.com/VoMinhKhoii/Kallo/commit/870a66f232533a112477335e827a1ece370053ca))


### Bug Fixes

* **auth:** close pre-hydration gaps in webview detection ([a803204](https://github.com/VoMinhKhoii/Kallo/commit/a803204be61db4d0fdc81896fa868021b1b24472))
* **auth:** handle Google OAuth block in in-app browsers ([3026f24](https://github.com/VoMinhKhoii/Kallo/commit/3026f24f35170fe3e1042326e6dd443fdcfcd418))
* **auth:** handle Google OAuth block in in-app browsers ([8e4bdcd](https://github.com/VoMinhKhoii/Kallo/commit/8e4bdcde168de1458786f7b8bbc5991e3d57e360))
* **auth:** resolve webview detection after hydration ([c068f7c](https://github.com/VoMinhKhoii/Kallo/commit/c068f7ce08312422eb619d600cd63699e269af92))
* **build:** drop value/type re-exports from the meal-sharing use-server barrel ([fe927e0](https://github.com/VoMinhKhoii/Kallo/commit/fe927e0b0a00879fca204ad229edfc4163c0e4b1))
* **circle:** address adversarial review — dialog tab, invites overflow, switcher error state ([e975a4f](https://github.com/VoMinhKhoii/Kallo/commit/e975a4fb61fb81eb9c4fa72fe4681a68a6870b94))
* **circle:** permanent redirect for retired friends route, hide avatar initial from AT ([babd02e](https://github.com/VoMinhKhoii/Kallo/commit/babd02e7855f4a96543eda027577cc523cbc7b60))
* **social:** close adversarial-review findings; lock chat tables to server-only ([56c23d3](https://github.com/VoMinhKhoii/Kallo/commit/56c23d37e0c6afbc4d100e998c2649e69daef6a1))
* **social:** harden share flow + direct-chat access per cross-model review ([6698bb3](https://github.com/VoMinhKhoii/Kallo/commit/6698bb32fd218531297787d0e655e4340f1c7b7b))


### Refactor

* **actions:** split meals server actions into per-concern modules ([48ab603](https://github.com/VoMinhKhoii/Kallo/commit/48ab603cfec1ddc2c1a634ed7b46bb42c1a802db))
* **admin:** split health and prompt queries out of queries.ts ([a1c5ab6](https://github.com/VoMinhKhoii/Kallo/commit/a1c5ab6ad72570a478d082ef0d2e33ac18bb894a))
* **admin:** split pipeline-summary into per-concern modules ([d6b46ab](https://github.com/VoMinhKhoii/Kallo/commit/d6b46ab0b9a93d73e75cdddd8fa70d65ea004034))
* **ai:** extract retry loop and embedding methods from gemini.ts ([523b2c4](https://github.com/VoMinhKhoii/Kallo/commit/523b2c4252e454395738c3fc2f4045e26b19edd9))
* **api:** extract request validation from the analyze-meal route ([4cafa84](https://github.com/VoMinhKhoii/Kallo/commit/4cafa849d5177874fe554f7d70340fe5f3204426))
* **api:** split analyze-meal debug route into step modules ([8e78155](https://github.com/VoMinhKhoii/Kallo/commit/8e781555bbb76e938cfe32c2f6ffb7f6fd9d0f0d))
* **brand:** split brand additions out of baselined files for the size ratchet ([06b56d6](https://github.com/VoMinhKhoii/Kallo/commit/06b56d6a94f9b9c077fe673e89ab91d55b873053))
* **circle:** borderless Threads-minimal feed + Circle nav label ([9e305c1](https://github.com/VoMinhKhoii/Kallo/commit/9e305c1d4e46c219f9d0c05230d353dcca3e91c0))
* **groups:** split circle service functions into per-domain modules ([9eeb4d6](https://github.com/VoMinhKhoii/Kallo/commit/9eeb4d6247a14ea80081d2a1558c26e80ace207b))
* **hooks:** extract optimistic-cache helpers from use-meal-mutations ([029afed](https://github.com/VoMinhKhoii/Kallo/commit/029afed1f2e75eeb10ecc1fc6d190e226c694926))
* **logging:** split FeedArea into view + controller + focused hooks ([77412e4](https://github.com/VoMinhKhoii/Kallo/commit/77412e4409aa2ba358ff1f3a649ffefa74cde261))
* **logging:** split PersistedMealCard into per-concern modules ([88f86f0](https://github.com/VoMinhKhoii/Kallo/commit/88f86f05fe5d8ae972ae82166bf9e390f2094643))
* **matching:** extract Phase 3b alias fallback from cascade.ts ([acba9af](https://github.com/VoMinhKhoii/Kallo/commit/acba9af1ddd6f607ce5f9d234e66709c8ca87838))
* **matching:** split source-matching into constants/ranking/matcher ([c1f9387](https://github.com/VoMinhKhoii/Kallo/commit/c1f93872eb470ef4953a734acfdf6a26e8146c50))
* **meals:** extract copyMealVerbatim, dedupe re-log and accept-share ([f45365a](https://github.com/VoMinhKhoii/Kallo/commit/f45365a085d39cb5a02cdd26704f74028a6bd1bc))
* **mobile:** split oversized Flutter widgets for the file-size ratchet ([e7e4ab7](https://github.com/VoMinhKhoii/Kallo/commit/e7e4ab7407f5163498f3a00a4c2c32b596564e13))
* **onboarding:** split ScreenBodyMetrics into body-metrics modules ([30a678d](https://github.com/VoMinhKhoii/Kallo/commit/30a678dc07cef888cdf5773fb2c750ef95757bf6))
* **pipeline:** extract bounded-macro math from nutrition.ts ([ce0c426](https://github.com/VoMinhKhoii/Kallo/commit/ce0c4266bed5bf9dab12aec56d831418705ed3bd))
* **pipeline:** extract orchestrator leaf modules ([bd9f75a](https://github.com/VoMinhKhoii/Kallo/commit/bd9f75ab22bd59cc5e88ce018e4e2a4afdb4d5a5))
* **pipeline:** split grounded-orchestrator (v2) into stage modules ([f129964](https://github.com/VoMinhKhoii/Kallo/commit/f1299646551342e0562087c97a29de1fe028ada0))
* **pipeline:** split runPipeline into stage modules under 400 LOC ([b59cac6](https://github.com/VoMinhKhoii/Kallo/commit/b59cac642a8cd1c99daba67ffb3923e25941cda9))
* **pipeline:** split v2/grounded/cheat schemas into schemas-v2.ts ([189ea5a](https://github.com/VoMinhKhoii/Kallo/commit/189ea5a725b59fc5e43f9893df1ff3dfae066422))
* **pipeline:** split v2→v1 verdict helpers out of bridge.ts ([5f83fb3](https://github.com/VoMinhKhoii/Kallo/commit/5f83fb30c863b278cbbb3a4492d131a6463f641c))
* **rate-limit:** split analysis-guards into focused modules ([21dd9bf](https://github.com/VoMinhKhoii/Kallo/commit/21dd9bf92ab167a5b7e0a239aa10bb662386138c))
* split oversized web files to satisfy the file-size ratchet ([6700d74](https://github.com/VoMinhKhoii/Kallo/commit/6700d74f958fd97701eb6e17e67fd3fd9bac9e5d))
* split oversized web files under the 400/200 LOC gate (wave W1-W2) ([4dd644a](https://github.com/VoMinhKhoii/Kallo/commit/4dd644a7f97755b7cef7aadf7cbed61b8e692eec))


### Documentation

* **agents:** lean root AGENTS.md, nested Flutter AGENTS.md, drop stale docs ([561875d](https://github.com/VoMinhKhoii/Kallo/commit/561875d50bafb8b070e6bacb4e000c623b4e77a9))

## [1.7.0](https://github.com/VoMinhKhoii/Kallo/compare/v1.6.0...v1.7.0) (2026-07-11)


### Features

* **api:** accept cheat slider levels on v1 confirm + cheat occasion routes ([c7b729d](https://github.com/VoMinhKhoii/Kallo/commit/c7b729d51282a950737ec061d9aecc29de0206f8))
* **dashboard:** boxless streaming ticker, sidebar dim, richer stream voice ([0228891](https://github.com/VoMinhKhoii/Kallo/commit/0228891c104e506bfaea6dbf7fc624c71b9f5601))
* **dashboard:** calm redesign — overlap fix, lean weight card, hardened type/color/chrome ([b89a8d3](https://github.com/VoMinhKhoii/Kallo/commit/b89a8d32361fdf155d807505bcf717181acb8dc9))
* **dashboard:** calm redesign + in-place streaming meal log ([b940041](https://github.com/VoMinhKhoii/Kallo/commit/b940041c175a5ca2d13507e392c034539e542e2a))
* **dashboard:** separate inputs from displays + adopt the calm system ([d3adec9](https://github.com/VoMinhKhoii/Kallo/commit/d3adec9570c153e20a94d43749a6037cf5e91a6e))
* **dashboard:** separate inputs from displays and adopt the calm system ([5e4add0](https://github.com/VoMinhKhoii/Kallo/commit/5e4add096c13f76f39442e4c3e2420f1fa8f829a))
* **dashboard:** stream meal analysis in place in the input bar ([e2e79e5](https://github.com/VoMinhKhoii/Kallo/commit/e2e79e5fd8ecb2d004bd115fc54148d5a7df4c0b))
* **dashboard:** width-driven heatmap squares in a content-sized card ([799d14f](https://github.com/VoMinhKhoii/Kallo/commit/799d14fc02df7561f1416bdaa00065b7a77a61a4))
* **deploy:** kallo.fit production launch — kallo-prod service, Cloudflare origin-lock, SEO ([376caf7](https://github.com/VoMinhKhoii/Kallo/commit/376caf7ccfee371be8722f185e56da519ba5bb15))
* **deploy:** kallo.fit production launch (kallo-prod, Cloudflare origin-lock, SEO) ([c14f8e0](https://github.com/VoMinhKhoii/Kallo/commit/c14f8e0da26cba8e12c9c8c0ab14390063a753f1))
* **design:** codify design-system foundations on Anthropic-calibrated tokens ([5a26ffc](https://github.com/VoMinhKhoii/Kallo/commit/5a26ffcaa0c5b7a99b45ea6bb1a4436255f3da97))
* **feedback:** add in-app user feedback on web + mobile ([88d9a71](https://github.com/VoMinhKhoii/Kallo/commit/88d9a7184f58da34cd55a2beb9c9a2e4f7208f96))
* **feedback:** in-app user feedback (bug / ingredient / idea) on web + mobile ([0d7f423](https://github.com/VoMinhKhoii/Kallo/commit/0d7f423ca398dce4dd5f505e78c3a01b5e833664))
* **landing-lab:** rebuild v3 as the scroll-morphing cuisine globe ([a91d60a](https://github.com/VoMinhKhoii/Kallo/commit/a91d60ac1f1196e193af8b13afab7df814948c3c))
* **landing-lab:** v3 cuisine globe — scroll-morphing continent tour with real day/night ([33637aa](https://github.com/VoMinhKhoii/Kallo/commit/33637aa07a37c9968ca847684220306305907f77))
* **mobile-nutrition:** stacked bar macro chart + accurate calorie over/under ([bf60115](https://github.com/VoMinhKhoii/Kallo/commit/bf60115ea256765fd19f796c4d83259ba21e2bda))
* **mobile/settings:** regroup Settings into Threads-style cards ([fee3458](https://github.com/VoMinhKhoii/Kallo/commit/fee34586c10d988baf5ea0c142c827ad88bc1dd4))
* **mobile:** cheat-meal data layer (models, slider math, SSE event, providers) ([e9f342a](https://github.com/VoMinhKhoii/Kallo/commit/e9f342a9662a8ea547f1f4a0acef419c8bbd4c53))
* **mobile:** cheat-meal logging UI + l10n ([68b5b4f](https://github.com/VoMinhKhoii/Kallo/commit/68b5b4fd2c1425d1b61ceee017a840e178d06bfc))
* **mobile:** neutral cheat days on the adherence heatmap ([eb04093](https://github.com/VoMinhKhoii/Kallo/commit/eb0409387a09274cbefdfda92f2023b0951b0d9f))
* **nutrition:** All/Complete calorie averages with buttery swap ([9a7be2a](https://github.com/VoMinhKhoii/Kallo/commit/9a7be2a49413f68f4451584adb0980d948c8acaa))
* **nutrition:** stacked bar chart + All/Complete calorie averages with swap ([27acee4](https://github.com/VoMinhKhoii/Kallo/commit/27acee4d5711aa00c188b10e3ff80cc321eec0a5))
* **web:** lean dashboard + nutrition to match the Flutter calm system ([cdd7a3f](https://github.com/VoMinhKhoii/Kallo/commit/cdd7a3fa505ee42698888f5d6b02b499791520bc))


### Bug Fixes

* **auth:** harden proxy allowlist + verify emailed links via Cloud Run ([0e22059](https://github.com/VoMinhKhoii/Kallo/commit/0e220597692ebb1c85e60fd501cd034ce30b1175))
* **auth:** harden proxy allowlist + verify emailed links via Cloud Run ([0de4606](https://github.com/VoMinhKhoii/Kallo/commit/0de4606ab771e150bf9e9ab74d61494aca4bf56d))
* **auth:** pin browser client cookie name to the Supabase project ref ([bfaeac5](https://github.com/VoMinhKhoii/Kallo/commit/bfaeac548016af1abc2cf6f6425aa1c4fa746d62))
* **dashboard:** always show the weight chart over a fixed 30-day window ([506cd81](https://github.com/VoMinhKhoii/Kallo/commit/506cd81cdb61dc1828bf5cb530f367cc94638dda))
* **dashboard:** center the heatmap cluster horizontally; taupe empty cells ([63dc911](https://github.com/VoMinhKhoii/Kallo/commit/63dc91163d79961b991da24307614f8e08798f86))
* **dashboard:** definite chart height below xl; tighter Today row; hidden meal scrollbar ([8aadeaf](https://github.com/VoMinhKhoii/Kallo/commit/8aadeaf9dc74c62f6ce341e68ffb99d9a610b59b))
* **dashboard:** keep heatmap cells square, guarantee full-width fill via row minimum ([04a53ba](https://github.com/VoMinhKhoii/Kallo/commit/04a53bad5be137e06cb876d60c09adad416d9136))
* **dashboard:** stretch-fit heatmap cells to both axes; air below the input bar ([747f4b2](https://github.com/VoMinhKhoii/Kallo/commit/747f4b2a566f69610d46b9008f8e1a6fcc7f7d75))
* **dashboard:** warm cream tooltip ink on the espresso surface (CodeRabbit) ([e77fa40](https://github.com/VoMinhKhoii/Kallo/commit/e77fa40880b73d040370587232ebf8bd1891b5e0))
* **deploy:** fix smoke-check exit-code leak; address review ([367dc5a](https://github.com/VoMinhKhoii/Kallo/commit/367dc5a469082209eba87f0ee5ada2587540a793))
* **deploy:** make cloud-run-prod first-deploy-aware ([2dfcee9](https://github.com/VoMinhKhoii/Kallo/commit/2dfcee9b86ce0e03684c5b34d489a7129ec4a090))
* **deploy:** make cloud-run-prod first-deploy-aware ([91e1816](https://github.com/VoMinhKhoii/Kallo/commit/91e18162dce5e327849c2f3ec21fb06917771fcd))
* **feedback:** cache mobile screenshot upload; harden upload quota ([338d9c5](https://github.com/VoMinhKhoii/Kallo/commit/338d9c5a307acd8c23b5152edf74bde69752b23a))
* **feedback:** drop web screenshot object-URL preview ([76539fd](https://github.com/VoMinhKhoii/Kallo/commit/76539fd7f180b19a301217471fe64bad86a95d8a))
* **feedback:** RLS-enforce screenshot upload + mount service-role secret ([4dcb3db](https://github.com/VoMinhKhoii/Kallo/commit/4dcb3db3086d042f49cf093de52fa3eb0604f172))
* **feedback:** upload screenshots via user session so RLS enforces ownership ([9cc6424](https://github.com/VoMinhKhoii/Kallo/commit/9cc642474520146edd294087e7d2de040bf7f006))
* **landing-lab:** address CodeRabbit review — dish guard + reduced-motion entrances ([800fe8a](https://github.com/VoMinhKhoii/Kallo/commit/800fe8a400a23bbcf701922b0861b0d7ba072ac5))
* **mobile/settings:** keep button semantics on disabled rows; retry busy state ([c0356b1](https://github.com/VoMinhKhoii/Kallo/commit/c0356b1fabc2fada8e1d72938b36df983820530a))


### Refactor

* **dashboard:** derive the stream ticker; collapse retry; polish loaders ([7aee8e5](https://github.com/VoMinhKhoii/Kallo/commit/7aee8e5a3287cb6f03cc24cdbb8a877d5844bb21))
* **dashboard:** pure-CSS heatmap layout — 1fr columns + aspect-square cells ([5d32912](https://github.com/VoMinhKhoii/Kallo/commit/5d32912fedcdc4524158d72ccd3328471f740586))
* **design:** adopt cn() for conditional classes; fix truncation ([ee771b5](https://github.com/VoMinhKhoii/Kallo/commit/ee771b5204c1dd8b82797113aeb544c8084724b3))
* **design:** adopt cn() in specimen components, drop dead eyebrow tokens ([5e4dd66](https://github.com/VoMinhKhoii/Kallo/commit/5e4dd66551466bea69dc9583418e01f0583168dd))
* **design:** sweep hardcoded warm hexes onto nham tokens ([ab15543](https://github.com/VoMinhKhoii/Kallo/commit/ab15543132f09887fec5cee72a2a085bd41f914c))
* **landing-lab:** keep only the winning v3 cuisine globe ([e32b546](https://github.com/VoMinhKhoii/Kallo/commit/e32b5462de776cab44f00102f2b23449c7e980e4))
* **mobile/settings:** align Settings rows on a shared icon gutter ([6ce9692](https://github.com/VoMinhKhoii/Kallo/commit/6ce96923e73cfc04e38a6dd432c786fabe99e3fd))
* **mobile/settings:** drop grouped-card surfaces, keep flat rows ([8bc2a91](https://github.com/VoMinhKhoii/Kallo/commit/8bc2a911c30d007b4697f4f3c7e536182ee47822))
* **mobile:** dedup cheat badge + fix curved-animation lifecycle ([1c35f29](https://github.com/VoMinhKhoii/Kallo/commit/1c35f2909e4ba4bf35d523f69debeaf29cafff76))
* **web:** apply post-redesign cleanups ([11a9a1c](https://github.com/VoMinhKhoii/Kallo/commit/11a9a1c600c714810babb7c064533a5d6b4c88a9))


### Documentation

* **mobile:** note cheat-meal parity in the architecture doc ([2f47237](https://github.com/VoMinhKhoii/Kallo/commit/2f4723770fe531a6a3d0e6c4a384ec071e448803))

## [1.6.0](https://github.com/VoMinhKhoii/Nham/compare/v1.5.0...v1.6.0) (2026-07-02)


### Features

* **barcode:** serving- and package-based amount selection ([a19808f](https://github.com/VoMinhKhoii/Nham/commit/a19808f99616f8b00145bc004210da83e5a91a0e))
* **circle:** port Circle (Groups) to the Flutter app at full parity ([b4f531f](https://github.com/VoMinhKhoii/Nham/commit/b4f531f661835d6e94487d7023bc79364efa60d4))
* **circle:** port Circle (Groups) to the Flutter app at full parity ([184d1f3](https://github.com/VoMinhKhoii/Nham/commit/184d1f3cbe3fd6875a42328f9493840da2c22053))
* **dashboard:** redesign weight chart (web + Flutter) with single-source forecast ([7506c25](https://github.com/VoMinhKhoii/Nham/commit/7506c251dafc6f5f1d0fa14891f37c2e18f0a921))
* **mobile:** port barcode scanning to the Flutter app ([52a0e79](https://github.com/VoMinhKhoii/Nham/commit/52a0e796f16e6c20727e487e1ab2465ec3d48c33))
* **mobile:** port barcode scanning to the Flutter app ([9ac2d7c](https://github.com/VoMinhKhoii/Nham/commit/9ac2d7c9285d96a68001c9975859222af3dd233c))


### Bug Fixes

* **auth:** proxy Supabase auth through Cloud Run for VN-blocked networks ([1cc1edd](https://github.com/VoMinhKhoii/Nham/commit/1cc1edd8640c09a43d6e74f476a1d16c464b4e7a))
* **circle:** address CodeRabbit review ([94d464a](https://github.com/VoMinhKhoii/Nham/commit/94d464a5acbf3de7a62115501905eccf34e617d0))
* **mobile:** apply pre-PR review fixes to barcode flow ([6eecaa6](https://github.com/VoMinhKhoii/Nham/commit/6eecaa683bda25162df3f85516596017bb98dca6))
* **mobile:** make the log sheet scroll-safe on short layouts ([a0ca934](https://github.com/VoMinhKhoii/Nham/commit/a0ca934ae2ae563757fc39f47d75ac96b33e5179))
* **mobile:** only add home-indicator inset when keypad is hidden ([b0caf57](https://github.com/VoMinhKhoii/Nham/commit/b0caf574db1c192d8f59c8d28bd3de96361c000b))
* **mobile:** pin log-weight Save button just above the keypad ([e5b84dc](https://github.com/VoMinhKhoii/Nham/commit/e5b84dc5c1bec19ea7bc356bc08f451b2b7724e6))
* **mobile:** size log-weight sheet to its content ([4885d48](https://github.com/VoMinhKhoii/Nham/commit/4885d48f208340ba82d7bd041155cb8cc477ce71))
* **mobile:** size log-weight sheet to its content ([42a57c7](https://github.com/VoMinhKhoii/Nham/commit/42a57c7c7fc9e5d8428588d8dd3fce359eb7d4cc))
* **settings:** let the settings header back button pop the route ([3cf7a46](https://github.com/VoMinhKhoii/Nham/commit/3cf7a46feec50ec1c59a4c2ccae55d25e1fee579))


### Documentation

* **design:** fold the mobile system into the nham-design skill ([8a80c07](https://github.com/VoMinhKhoii/Nham/commit/8a80c07e437c3a8fab503e1069fc55dd7deebd8b))

## [1.5.0](https://github.com/VoMinhKhoii/Nham/compare/v1.4.0...v1.5.0) (2026-07-01)


### Features

* **auth:** enforce one account per email + Connect-account flow ([21b3de1](https://github.com/VoMinhKhoii/Nham/commit/21b3de181483dd99284207f4783e1327fee9b82e))
* **auth:** native Google sign-in, one-account-per-email, account linking + CSP ([24612cc](https://github.com/VoMinhKhoii/Nham/commit/24612cc08d35c23191c1bdd365e7f246d0cbbba1))
* **auth:** nonce CSP, duplicate-email contract guards, linking UX polish ([66c26d5](https://github.com/VoMinhKhoii/Nham/commit/66c26d5d6cb5f4f2c4ee250924fab2f9f62aa54a))
* barcode scanning ([3d1d343](https://github.com/VoMinhKhoii/Nham/commit/3d1d343b5f60f70e9208cb507b416e51422e62d3))
* **meals:** share to circle by default on every meal-creation path ([c95b915](https://github.com/VoMinhKhoii/Nham/commit/c95b915fb148fd28fd2cb91f2cd8bc14c4e7bbc8))
* **meals:** share to circle by default on every meal-creation path ([3d7493d](https://github.com/VoMinhKhoii/Nham/commit/3d7493d8b75579c42634b90a017d1afaf9ae5c24))
* **mobile:** modernize dashboard & nav mobile UX ([d7d05e6](https://github.com/VoMinhKhoii/Nham/commit/d7d05e6a9e6896144b155b3b8076e864944bd3e9))
* **mobile:** modernize dashboard & nav mobile UX ([8a146a9](https://github.com/VoMinhKhoii/Nham/commit/8a146a9a73519bf25acd448dd9872af5f3328f14))
* **mobile:** switch Google sign-in to native flow ([ed86d1e](https://github.com/VoMinhKhoii/Nham/commit/ed86d1e4f03c9d399fe069a1579974367e292220))
* **nutrition:** compact suggested-foods sheet + clearer drawer hierarchy ([eb9c318](https://github.com/VoMinhKhoii/Nham/commit/eb9c3186695a82c0e76690917f29988dadddc14c))
* **nutrition:** derive food suggestions from the composition DB for any nutrient ([4f415d9](https://github.com/VoMinhKhoii/Nham/commit/4f415d9543e9208b1871e3654e95747cfb22e9a8))
* **nutrition:** filter impractical foods from candidate suggestions ([fdfb9c9](https://github.com/VoMinhKhoii/Nham/commit/fdfb9c9b20879bf69daf9626f58ca57f6f1af9d9))
* **nutrition:** mobile foods sheet — DB-derived foods, reserve + cycle ([df07081](https://github.com/VoMinhKhoii/Nham/commit/df070813db6a95f9e0c4e445ffd14e62281bcffc))
* **nutrition:** redesign mobile Nutrition tab into a single dense view ([64bdf9c](https://github.com/VoMinhKhoii/Nham/commit/64bdf9c3cb5de0aed8f73f05a101ac0455a5e35a))
* pre-launch UX overhaul (mobile/Flutter) — full audit, Waves 0–3 ([355073c](https://github.com/VoMinhKhoii/Nham/commit/355073cae195556f7e7dcbcbbde557131c2affd7))


### Bug Fixes

* address CodeRabbit review comments ([59f6405](https://github.com/VoMinhKhoii/Nham/commit/59f64059702b9739c51ea6c74e1361474eb94bc5))
* **barcode:** address CodeRabbit review comments on [#162](https://github.com/VoMinhKhoii/Nham/issues/162) ([dfc6e89](https://github.com/VoMinhKhoii/Nham/commit/dfc6e890fa11f55e03502f653370266561998e08))
* **barcode:** address review escalations (races, timeout, i18n errors) ([f7ac129](https://github.com/VoMinhKhoii/Nham/commit/f7ac12997a10886327e4306e987e4f26891799dc))
* **barcode:** second round of CodeRabbit review fixes ([80b3322](https://github.com/VoMinhKhoii/Nham/commit/80b3322911ecbb1d713257b2d7d4af35fa5f5d27))
* **ci:** interpret migration timestamps as UTC + re-date off-source migration ([d66dc02](https://github.com/VoMinhKhoii/Nham/commit/d66dc0264923a737147e444dade0ac862271d9b7))
* **dashboard-mobile:** equalize weight field and button height ([e4833dd](https://github.com/VoMinhKhoii/Nham/commit/e4833ddd2fc74b768e840ad6b60cee1b43167827))
* **db:** remove back-dated add_off_ingredient_source migration ([9ca5d7a](https://github.com/VoMinhKhoii/Nham/commit/9ca5d7ae7a56cf5f4f3f7ff4455015422cfe49f4))
* **mobile:** settle nav drawer on canceled edge-swipe ([9af7a06](https://github.com/VoMinhKhoii/Nham/commit/9af7a06b57a3eefb3cbfbfc11cee7790988ffede))
* **nutrition-mobile:** add missing vi 'one' plural for partialNote ([831cd6a](https://github.com/VoMinhKhoii/Nham/commit/831cd6af3efed5a09d558c1d3f892ca960c37627))
* **nutrition-mobile:** clamp food chip width to stop Wrap overflow ([6e14403](https://github.com/VoMinhKhoii/Nham/commit/6e1440327103b81531720eed935d65fd88fcc24c))
* **nutrition:** default to sex-neutral average targets when sex is unknown ([482ba13](https://github.com/VoMinhKhoii/Nham/commit/482ba133a0332de1f18684f585c11c5bcbbe583b))
* **nutrition:** type resolved target unit as the mg|mcg union ([638138c](https://github.com/VoMinhKhoii/Nham/commit/638138c3804dd4603077246fea694f3648652fa2))


### Refactor

* **barcode:** review-applied cleanups + a11y for scanner dialog ([34bc31e](https://github.com/VoMinhKhoii/Nham/commit/34bc31e3298a99191c76bb17aeb8392391c926c9))
* **mobile:** flatten onboarding nudge card ([e7c676a](https://github.com/VoMinhKhoii/Nham/commit/e7c676a0493d27711e8ed2af987231fb23db96a2))
* **nutrition:** drop vestigial supportsCandidates + table-drive bucket unit ([0ecba5b](https://github.com/VoMinhKhoii/Nham/commit/0ecba5b98ee4a55529147fec06ded94d3dc6a038))
* **nutrition:** model VN iron target as age-banded ([4360bca](https://github.com/VoMinhKhoii/Nham/commit/4360bca97592077a77e8e0b01191a42fb775f6fa))

## [1.4.0](https://github.com/VoMinhKhoii/Nham/compare/v1.3.0...v1.4.0) (2026-06-26)


### Features

* **app:** brand-voiced loading + error boundaries and pending-nav feedback ([7940ddc](https://github.com/VoMinhKhoii/Nham/commit/7940ddc07c6ff8fd10ba55c6bac62c447c4bc406))
* **app:** put the daily verb and the brand in the desktop rail ([d546a53](https://github.com/VoMinhKhoii/Nham/commit/d546a539d64e25c339643d122fa28ff65f500ea5))
* **auth:** collapse the dialog's triple mode-statement, lead with Google ([c17efd5](https://github.com/VoMinhKhoii/Nham/commit/c17efd536c24413770990e672a09377f753a1c99))
* **auth:** keep auth on the invite page instead of teleporting to marketing ([7e050f5](https://github.com/VoMinhKhoii/Nham/commit/7e050f5e8123f5f9eb9cc53756bea5a18cfc5fbf))
* **auth:** password recovery, persistent check-email, and inline errors ([9adbfd0](https://github.com/VoMinhKhoii/Nham/commit/9adbfd0fef6bb852b2e1ded4ffc51b5b53242e22))
* **dashboard,logging:** design the over-target state, retire the pill and trend arrows ([2f60761](https://github.com/VoMinhKhoii/Nham/commit/2f60761976d67391e92274eb819800a7fe242aa8))
* **dashboard:** stage heatmap by data age + day-0 empty card ([6b19b35](https://github.com/VoMinhKhoii/Nham/commit/6b19b35c976763c0d6840f21b7d5cec08ad37c43))
* **dashboard:** un-invert to a scrolling page with a generous Today band ([9eae371](https://github.com/VoMinhKhoii/Nham/commit/9eae371c8287ce0526defb0e58a5ef98b0599d52))
* **groups:** add "How you appear" display-name row to the invite dialog ([98d40b4](https://github.com/VoMinhKhoii/Nham/commit/98d40b4a95fa87c1f6fb68d7e542eda560883a4e))
* **groups:** seat the user at their own table + a presence strip ([588fafa](https://github.com/VoMinhKhoii/Nham/commit/588fafa7ffdc024d99c239401cff3a85274eb1c5))
* **invite:** resolve invite-accept in place, no teleport ([c373811](https://github.com/VoMinhKhoii/Nham/commit/c373811bdde4b50b9e352a35c1a359ee34b24cf0))
* **landing,nutrition:** remove all surfaced uncertainty per founder direction ([39997d1](https://github.com/VoMinhKhoii/Nham/commit/39997d12bc7a47d4199a2f43f65502e4b83fe748))
* **landing:** playable hero demo + editorial problem rebuild ([b821f41](https://github.com/VoMinhKhoii/Nham/commit/b821f414a4e2a5bf49fd683f2a10c433ee21daed))
* **landing:** real anchors, honest footer, and a true-pitch subtitle ([fd8eab7](https://github.com/VoMinhKhoii/Nham/commit/fd8eab7f1ef9171dab2512173d72bf77796e8838))
* **logging:** "fix it in words" — NL-refine a persisted meal ([ff3b7dd](https://github.com/VoMinhKhoii/Nham/commit/ff3b7dde7147a6957cada402f0dbb8700446adbd))
* **logging:** "Log again" re-logs any meal from the feed ([1987e28](https://github.com/VoMinhKhoii/Nham/commit/1987e28f3b6e502bcd72ba221d1859ee62f2e93a))
* **logging:** center manual composer, grow ingredients upward ([0c61f1e](https://github.com/VoMinhKhoii/Nham/commit/0c61f1ea949fa445b2722e7a3ee366ec7f208f2e))
* **logging:** center the composer when empty, animate to bottom on log ([bd7dfbf](https://github.com/VoMinhKhoii/Nham/commit/bd7dfbf0c2989b40f6626a299e1eea1d5a725946))
* **logging:** Cronometer-style manual logging with semantic search ([9afe1aa](https://github.com/VoMinhKhoii/Nham/commit/9afe1aa80e9249cedb58f7ce309560c5d4ac207a))
* **logging:** deterministic Cronometer-style manual logging on web ([a713e13](https://github.com/VoMinhKhoii/Nham/commit/a713e134d877350dec5e1b6feb457465e3edea58))
* **logging:** edit a persisted meal — gram steppers + per-row remove ([0691682](https://github.com/VoMinhKhoii/Nham/commit/0691682627fe50ef5607cbb3f4e426bd4f152b06))
* **logging:** flat reverse-chronological day list with sticky month dividers ([55cc9da](https://github.com/VoMinhKhoii/Nham/commit/55cc9dae70ebe39c4e24be764070de87aa11aa83))
* **logging:** make the input bar itself the centered empty state ([86349bf](https://github.com/VoMinhKhoii/Nham/commit/86349bfac11a82c70bb807e2db95d0347f4cccb9))
* **logging:** manual-log UX — save raw text, name below, dropdown upward ([10c72be](https://github.com/VoMinhKhoii/Nham/commit/10c72bebbb77ea4731c073e530a79caf20c94360))
* **logging:** remove a meal with 5-second undo ([bde22c1](https://github.com/VoMinhKhoii/Nham/commit/bde22c146b70f9a31a8581e1c30c7fb2a5169d2c))
* **mobile:** Cronometer-style manual logging sheet ([6614c8b](https://github.com/VoMinhKhoii/Nham/commit/6614c8bb204faa4dbc570bfa55b3931f0528691b))
* **nutrition:** per-day time axis on the rhythm figure ([1d9ea36](https://github.com/VoMinhKhoii/Nham/commit/1d9ea36514c2868ae9a91941af183a9e2b358406))
* **nutrition:** per-nutrient day-strips on spotlight + steady rows ([96d225e](https://github.com/VoMinhKhoii/Nham/commit/96d225e32d58429baca06a40c77383c45190e346))
* pre-launch UX overhaul (web) — full audit, Waves 0–3 ([f71388c](https://github.com/VoMinhKhoii/Nham/commit/f71388cd863be9a22e701907497150e9d974b079))
* **pwa:** brand app icons, cream manifest, and authed-home redirect ([adb9aba](https://github.com/VoMinhKhoii/Nham/commit/adb9aba8820d0ce50feda6615af1a01b4c7f55d2))
* **pwa:** mobile bottom tab bar + shell-level log action ([aabbae7](https://github.com/VoMinhKhoii/Nham/commit/aabbae735a5f369502083191045ab30b5d379424))
* **pwa:** tier-1 offline page + flag-gated service worker ([2c229bb](https://github.com/VoMinhKhoii/Nham/commit/2c229bbe4b036937e6bbdc90659fabf08afbbb32))
* **search:** semantic fallback for manual ingredient search ([94fc7e8](https://github.com/VoMinhKhoii/Nham/commit/94fc7e86c74a683e37b73af3cf9518e74e5870a6))
* **settings:** account deletion + data export with full backend ([a5c1256](https://github.com/VoMinhKhoii/Nham/commit/a5c12564128df366eb4aa5047a73e55ed593806e))
* **settings:** flatten routed tabs into one anchored page ([01a23c0](https://github.com/VoMinhKhoii/Nham/commit/01a23c0b90346a790d39db9133eb531901daea2a))
* **settings:** goal before→after ritual + consequence-aware save ([a9580ff](https://github.com/VoMinhKhoii/Nham/commit/a9580ffd1b089ee1a2926d345b26454787d72457))
* **settings:** stop fabricating body-metric defaults + add a language row ([0de3724](https://github.com/VoMinhKhoii/Nham/commit/0de37249f379dc821564dc5bebd2c6aa8279bf85))
* **ux:** one-tap NL refine, presence skeleton, offline system fonts ([57855b3](https://github.com/VoMinhKhoii/Nham/commit/57855b325e49ae8a863b05c6c9506299ff1c5c3d))


### Bug Fixes

* add missing t dependency to useCallback ([6b3e959](https://github.com/VoMinhKhoii/Nham/commit/6b3e959e8957e25bd7cbdd9ce952840a35a14039))
* address CodeRabbit review — 8 fixes across web, Flutter, and docs ([6e9059d](https://github.com/VoMinhKhoii/Nham/commit/6e9059d20aeb4fa105fa7d89ef9824533f6d86f0))
* **auth:** make auth dialog accessible (dialog role, focus trap, Escape) ([b9e05d1](https://github.com/VoMinhKhoii/Nham/commit/b9e05d1017d33b31de0443244a3e0d2c5f78bf5c))
* **dashboard:** tactical brand sweep — solid cards, localized weekdays ([f515cf8](https://github.com/VoMinhKhoii/Nham/commit/f515cf8da8b043692fbe728935304781fe8829a5))
* **i18n:** cover Vietnamese diacritics with a DM Sans sans companion ([e1132bf](https://github.com/VoMinhKhoii/Nham/commit/e1132bfcea53c51a3d17f0edc9256049910f2c28))
* **i18n:** format meal time labels with the active app locale ([e80d6ad](https://github.com/VoMinhKhoii/Nham/commit/e80d6ad02797445be3d7a7bfe01c47d21c28a3e7))
* **i18n:** use the real ellipsis character in display copy ([16b8d5f](https://github.com/VoMinhKhoii/Nham/commit/16b8d5f41f374724df5d9169efc98b2e7e4e8365))
* **landing:** load the brand fonts, restore diacritics, remove fabricated proof ([f917a39](https://github.com/VoMinhKhoii/Nham/commit/f917a396e623a46249156ee8520002723bd4c71e))
* **logging:** harden meal-card edit/log-again/manual logic; hide fix-with-words ([1863ada](https://github.com/VoMinhKhoii/Nham/commit/1863ada99bed958df7b4db66542d53a9c951cf59))
* **logging:** harden NL-refine error path, races, and length budget ([9e37d8f](https://github.com/VoMinhKhoii/Nham/commit/9e37d8ff5cbe27c2e0a676f1eddb8f6978a265e8))
* **logging:** manual composer spans full width when centered ([d7423e0](https://github.com/VoMinhKhoii/Nham/commit/d7423e04b57d9eabc52c900a5706f2e3aa042911))
* **meals:** keep share state when editing a meal's amounts ([1dd6f35](https://github.com/VoMinhKhoii/Nham/commit/1dd6f350bd43bd46414cf6ee5ae363033434e2bb))
* **nav:** redirect dead settings routes and wire 'see how it works' CTAs ([235c893](https://github.com/VoMinhKhoii/Nham/commit/235c893c12e7e29f96494f0e0bd42efd07623529))
* **pwa:** auto-submit the dashboard→logging handoff (kill the double-submit) ([5821df6](https://github.com/VoMinhKhoii/Nham/commit/5821df6d920231fadac30ac571b98077eef085a1))
* **search:** always rank-fuse with a weighted semantic arm ([9c39cb5](https://github.com/VoMinhKhoii/Nham/commit/9c39cb508b98848c5e471d968632d44b6797f087))
* **search:** de-saturate fuzzy ranking with canonical-name tie-break ([f9015bc](https://github.com/VoMinhKhoii/Nham/commit/f9015bcd2c824f30d89136f80e9ad890634a9234))
* **search:** rank manual ingredient search by word_similarity ([e2de415](https://github.com/VoMinhKhoii/Nham/commit/e2de415f1257e15147460b673209a74aa61ed1dc))
* **search:** rank-fuse manual ingredient search instead of gating semantic ([fea2258](https://github.com/VoMinhKhoii/Nham/commit/fea225809d6de5f86eb078f72f2a512276771854))
* **security:** harden auth redirects, admin client, logs, and data export ([e5ea0a3](https://github.com/VoMinhKhoii/Nham/commit/e5ea0a3d0f23bce5fd21bf234bd2957713f5d1e7))
* **ui:** hold Lora to weight 400, never heavier ([cf8ecc1](https://github.com/VoMinhKhoii/Nham/commit/cf8ecc1cf0613b76873694f10e26186f7f5a4d68))
* **ui:** re-clothe error states in warm nham-danger token ([1d44a3f](https://github.com/VoMinhKhoii/Nham/commit/1d44a3ffab8ef07e12f0f9ef5295ab3e0e82deb4))
* **ux:** minor sweep — SELECT as typing target, sentence-case labels ([288d832](https://github.com/VoMinhKhoii/Nham/commit/288d832290ec04e14cc44c7ce6edc02aa04697bc))


### Performance

* **pipeline:** hybrid RRF retrieval in one round trip per arm ([b2f62d9](https://github.com/VoMinhKhoii/Nham/commit/b2f62d91642a7f575e94911de7503da2ef6b2ff9))


### Refactor

* **app:** nest components/app into navigation/ and shell/ ([35a80ac](https://github.com/VoMinhKhoii/Nham/commit/35a80accdc8ab61e19b2648630f5c2e9c81e4168))
* **feed:** extract useMealCardActions from feed-area god component ([20be89f](https://github.com/VoMinhKhoii/Nham/commit/20be89f0c224afec3f377d78536b0591281da212))
* **feed:** nest logging/feed cards into domain subfolders ([9fc9894](https://github.com/VoMinhKhoii/Nham/commit/9fc98944d35b1c95e8eeb6f24a6036ab2f0657dc))
* **hooks:** nest hooks/ into domain groups ([299d5fe](https://github.com/VoMinhKhoii/Nham/commit/299d5fee9fbe6b70447919046699b6c82c644a71))
* **meals:** extract buildMealItemGroupsFromRows, dedupe 3 rebuild sites ([0bc676d](https://github.com/VoMinhKhoii/Nham/commit/0bc676d4d09b74e7d322ca5de4b566b662ac0227))
* **meals:** nest lib/actions/meals/ and split out the type shapes ([46ed4b9](https://github.com/VoMinhKhoii/Nham/commit/46ed4b9f15a57bd8e81ad460fa87fe9094471398))
* **nutrition:** lift DailyRhythm legend + PullQuote out of the template register ([b0ed539](https://github.com/VoMinhKhoii/Nham/commit/b0ed53984666d3aa2a64d830ea1dffda6651d651))
* **nutrition:** re-token Patterns to the brand register ([688e6ae](https://github.com/VoMinhKhoii/Nham/commit/688e6ae130ad416bd482854bbaffcbd8be876cd2))
* **pipeline:** nest lib/ai/pipeline into shadow/, telemetry/, config/ ([ac19c1b](https://github.com/VoMinhKhoii/Nham/commit/ac19c1bbc5517a2555c44f2759294365c3a53788))
* **quality:** extract useAsyncAction, decompose day-series, drop unsafe casts ([c1e13b5](https://github.com/VoMinhKhoii/Nham/commit/c1e13b52ba42057842499532c73ac2880e3980f4))
* simplify and modularize manual logging + matching changes ([052190a](https://github.com/VoMinhKhoii/Nham/commit/052190accbec35192d2879cc3c7de2f05da0e328))
* structure cleanup — folder nesting, font utilities, god-component split ([27953d9](https://github.com/VoMinhKhoii/Nham/commit/27953d9ff70f42eaeca4c2acc3cb90103b18bc78))
* **ui:** replace inline fontFamily styles with font utility classes ([8f58a29](https://github.com/VoMinhKhoii/Nham/commit/8f58a296127f985d1cba2d953320e8f59e6fefe2))

## [1.3.0](https://github.com/VoMinhKhoii/Nham/compare/v1.2.0...v1.3.0) (2026-06-10)


### Features

* **cheat:** alternating top/bottom stop labels + drinks ramp ordering ([8d61ab8](https://github.com/VoMinhKhoii/Nham/commit/8d61ab888d7b5fd4abda4aaa1780ac04d69890cd))
* **cheat:** cheat-meal logging via interpretable sliders ([65967c0](https://github.com/VoMinhKhoii/Nham/commit/65967c05870eed272e4a2e796bec304e2cf45e44))
* **cheat:** mode picker + Light/Medium/Heavy intensity; drop rationale + connector ([148cc58](https://github.com/VoMinhKhoii/Nham/commit/148cc5837565e96f60caabc2f44fe1dd292b2219))
* **dashboard:** per-day calorie progress ring on the mobile week strip ([ac73108](https://github.com/VoMinhKhoii/Nham/commit/ac73108a6656ca96309bfe06cc873d6733b7755a))
* **mobile-flutter:** add Flutter 1:1 port of the mobile app ([7723110](https://github.com/VoMinhKhoii/Nham/commit/772311008df814f6f2abcf2931d6419521828915))
* **mobile-flutter:** dashboard header greeting, week strip, card alignment ([5a449f0](https://github.com/VoMinhKhoii/Nham/commit/5a449f090c2b1a8a00b19fe2a21f5294048f844b))
* **mobile-flutter:** dashboard surface polish (round 2) ([b9bc9ab](https://github.com/VoMinhKhoii/Nham/commit/b9bc9ab13bea6ced59ae29e2652bf1cc000f7e78))
* **mobile-flutter:** force first-run onboarding + dual presentation + setup interstitial ([7d94c3a](https://github.com/VoMinhKhoii/Nham/commit/7d94c3a7fa0f38a43e73fad42b1c3539a7b0777b))
* **mobile-flutter:** onboarding polish (daily-target card, flags, transitions) ([9515c3f](https://github.com/VoMinhKhoii/Nham/commit/9515c3fe0e894eab1854f33a29554b9cea1f77f3))
* **mobile-flutter:** redesign dashboard — flat, high-contrast system ([d7f8465](https://github.com/VoMinhKhoii/Nham/commit/d7f8465abcd1fe0584fd67826f0a63706dd51bd4))


### Bug Fixes

* **cheat:** address CodeRabbit review on [#152](https://github.com/VoMinhKhoii/Nham/issues/152) ([9adb7d0](https://github.com/VoMinhKhoii/Nham/commit/9adb7d0be56587e2559ad1f893e428b961ada7f7))
* **cheat:** polish slider card + mode picker UI ([b84c46c](https://github.com/VoMinhKhoii/Nham/commit/b84c46ce1b39e548687cc79c709269cb38c6ae76))
* **cheat:** preserve in-progress slider levels across background refetch ([8927360](https://github.com/VoMinhKhoii/Nham/commit/89273603daa37941130099e35cefcb8e344c3f4e))
* **cheat:** stop right-edge label collapse + move Save outside the card ([78296ef](https://github.com/VoMinhKhoii/Nham/commit/78296efc4114cba76885710f62bbc245509f3893))
* **cheat:** widen slider scenario labels instead of title readout ([476e07a](https://github.com/VoMinhKhoii/Nham/commit/476e07a5284945e26d7fca63b5b45a6aec8f4c10))
* **ci:** make biome lint pass on feat/mobile-flutter ([3fe620b](https://github.com/VoMinhKhoii/Nham/commit/3fe620b0b90c459a331229e5f423e588f821504e))
* **dashboard:** apply pre-PR review auto-fixes ([96d2b33](https://github.com/VoMinhKhoii/Nham/commit/96d2b3389527a054e126627418b254603f42a95d))
* **db:** regenerate cheat snapshot on the group-tracking baseline ([3c2cbc0](https://github.com/VoMinhKhoii/Nham/commit/3c2cbc0c55dd39941ba2af8020aae6e898d620bc))
* **logging:** harden confirm reconciliation per pre-PR review ([ce39e46](https://github.com/VoMinhKhoii/Nham/commit/ce39e469808d334e4d82ba9aad82a2b938cd5eee))
* **logging:** keep calorie ring synced after saving the first meal ([723da40](https://github.com/VoMinhKhoii/Nham/commit/723da40a39a32e90282db446d79a5e87320c4f90))
* **logging:** refresh dashboard ring after save + add save-meal e2e coverage ([125814a](https://github.com/VoMinhKhoii/Nham/commit/125814af1d67cad5f6227512f6a0cfc3bc367301))
* **meals:** move PersistedMeal builders out of the 'use server' module ([a02bed9](https://github.com/VoMinhKhoii/Nham/commit/a02bed926d9afaa87ce9f03c7fac48b82ef5ada3))
* **mobile-flutter:** refresh dashboard after logging a meal ([c150235](https://github.com/VoMinhKhoii/Nham/commit/c1502359c3bd3cd2a6c2f76f55c16a4b915dffaf))
* **mobile-flutter:** repair auth flow + register OAuth deep link ([6d84f02](https://github.com/VoMinhKhoii/Nham/commit/6d84f02fefe150fac21d07b4f3fede621d8724ac))
* **mobile-flutter:** repair fastlane beta lane for Ruby 4.0 / fastlane 2.235 ([feadfd5](https://github.com/VoMinhKhoii/Nham/commit/feadfd5303f59ef9ad7f5ac9756211438301133f))
* **mobile-flutter:** surface analyze stalls + confirm failures ([4be6e77](https://github.com/VoMinhKhoii/Nham/commit/4be6e776c6ffd55c108a7fcdcaaf9e81f9a129c6))


### Performance

* **api:** memoize auth per request + harden confirm cache writes ([6073399](https://github.com/VoMinhKhoii/Nham/commit/60733994519df06d1a10b2c96450e177660517ba))
* **logging:** reconcile saved meal from confirm response, drop day refetch ([fdc8fcb](https://github.com/VoMinhKhoii/Nham/commit/fdc8fcba1a8474cc25ef7ec0a32acebf68820685))


### Refactor

* **cheat:** share macro-color constant + fix stop-label contrast ([db95d74](https://github.com/VoMinhKhoii/Nham/commit/db95d743200d8871641ab5334aa871c76b8d9514))
* **logging:** extract shared upsertById cache helper ([bd0f184](https://github.com/VoMinhKhoii/Nham/commit/bd0f184ced45d4456d3eac9533d023f94d69362f))
* **meals:** pre-generate ingredient ids instead of relying on RETURNING order ([4f3f5f5](https://github.com/VoMinhKhoii/Nham/commit/4f3f5f58f380a6c345f85af3257354bfd4203e97))
* **meals:** share PersistedMeal builders across save and load paths ([5620951](https://github.com/VoMinhKhoii/Nham/commit/5620951dc730693bb3e3c46851c7c894d9ff64d3))


### Documentation

* **agents:** point mobile work at apps/docs/mobile + add doc-upkeep rule ([d822cdd](https://github.com/VoMinhKhoii/Nham/commit/d822cdd546235078055839155bfd4737c4939f17))
* **mobile:** add apps/docs/mobile (development, releasing, architecture) ([7a5a0c3](https://github.com/VoMinhKhoii/Nham/commit/7a5a0c358bc6bc96006b0240edf975146c2682e6))

## [1.2.0](https://github.com/VoMinhKhoii/Nham/compare/v1.1.0...v1.2.0) (2026-06-02)


### Features

* **api:** add /api/v1 REST surface with Bearer auth for mobile ([47dd6ab](https://github.com/VoMinhKhoii/Nham/commit/47dd6abc9060aec2fcd4acabae49b0a79555fb84))
* **api:** add aggregate GET /api/v1/dashboard endpoint ([53ea8e3](https://github.com/VoMinhKhoii/Nham/commit/53ea8e33b759f88776dbf30920def70008a7daa0))
* **auth:** thread invite return-path through sign-in/up and OAuth ([5b1b0d0](https://github.com/VoMinhKhoii/Nham/commit/5b1b0d048d1d74628c6035ebf037883631112af6))
* **groups:** add /api/v1/groups REST API, services, and hooks ([c91e3b6](https://github.com/VoMinhKhoii/Nham/commit/c91e3b6d4438653a3612a608b0dd7990748b2165))
* **groups:** add Circle social data model, RLS, and isolation tests ([f33b1e1](https://github.com/VoMinhKhoii/Nham/commit/f33b1e12e714afc727b08da38d040141f9b6cf1b))
* **groups:** add Circle wall, add-friend, and post-save share toggle UI ([cb890fe](https://github.com/VoMinhKhoii/Nham/commit/cb890fe9673a2bf0cb2f6a1cc9cc632979b1df63))
* **groups:** add claim-handle flow and a functional invite link ([782ed37](https://github.com/VoMinhKhoii/Nham/commit/782ed37ec91b207a8c16d76f6670873a55ebe258))
* **groups:** add Macro Card OG image and native share ([d5342fe](https://github.com/VoMinhKhoii/Nham/commit/d5342fe3942d1a6e19833237038a5e539cf56608))
* **groups:** add skeleton loading to the circle wall ([7cd3dc4](https://github.com/VoMinhKhoii/Nham/commit/7cd3dc482e603bad2b342e4de155d740d1c8af9d))
* **groups:** Circle social layer — opt-in meal sharing, friends, Macro Card ([f927f78](https://github.com/VoMinhKhoii/Nham/commit/f927f78738d89f97c32f0503ac555dabd02e248c))
* **groups:** replace handle search with Locket-style link invites ([a5a107f](https://github.com/VoMinhKhoii/Nham/commit/a5a107fdf9af2e7bd04ff7ad682386c1a8870e46))
* **groups:** scope the handle directory behind RLS + exact-match RPC ([d06badd](https://github.com/VoMinhKhoii/Nham/commit/d06baddd45a43553dfebc9f6542125abae8a91dc))
* **mobile:** dashboard + weight surface (Phase 4) ([9ee7aac](https://github.com/VoMinhKhoii/Nham/commit/9ee7aac6049a5ba6ef738cb26ae419444a978602))
* **mobile:** dashboard aggregate fetch, perf fixes, folder reorg ([9308a83](https://github.com/VoMinhKhoii/Nham/commit/9308a83c60a333a89c60f491a383a139695cf4a5))
* **mobile:** design-system foundation (tokens, fonts, primitives) ([eb6544b](https://github.com/VoMinhKhoii/Nham/commit/eb6544b274430f86978743f4fe95d6b2542c5c5f))
* **mobile:** i18n-migrate auth, logging, and today-section strings ([5e7d47e](https://github.com/VoMinhKhoii/Nham/commit/5e7d47edb71dbcc272f021443a8a808f5f4d04ff))
* **mobile:** logging date chip + date selection + meal-card fidelity ([c877ad9](https://github.com/VoMinhKhoii/Nham/commit/c877ad96ceefe788f5ab8afc6e9e7feca0b05e40))
* **mobile:** logging wedge — streaming meal analysis, feed, confirm ([87972ce](https://github.com/VoMinhKhoii/Nham/commit/87972ce731e500d8406ecab262db0dc348005ec8))
* **mobile:** match logging UI 1:1 to web mobile view ([237a065](https://github.com/VoMinhKhoii/Nham/commit/237a065330c5efb41b8e6b1449090d2ff3874342))
* **mobile:** Phase 6 — observability, locale-from-profile, warmup, EAS config ([804833f](https://github.com/VoMinhKhoii/Nham/commit/804833fc6a5e496897a8026053314ae09729baf7))
* **mobile:** port nutrition screen 1:1 from web (Phase 5a) ([ee53abc](https://github.com/VoMinhKhoii/Nham/commit/ee53abc9c54668534b66c056ede8f29a5a9d25fb))
* **mobile:** port onboarding wizard 1:1 from web (Phase 5c) ([857c73c](https://github.com/VoMinhKhoii/Nham/commit/857c73c74f9bcdaa51e61db1ea61d827e1b61c7b))
* **mobile:** port settings (profile) screen 1:1 from web (Phase 5b) ([b553f45](https://github.com/VoMinhKhoii/Nham/commit/b553f4593f18e72d3a68d1a0a3c0d82facd5a0f6))
* **mobile:** re-port weight card + 90d heatmap 1:1 from web ([2d824b1](https://github.com/VoMinhKhoii/Nham/commit/2d824b122d34a5f815936440c4108634cf70f710))
* **mobile:** React Native/Expo app + /api/v1 REST surface ([d816b29](https://github.com/VoMinhKhoii/Nham/commit/d816b29521adb7aeba9a0c0f6fd5467961226be1))
* **mobile:** replace bottom tabs with hamburger + drawer sidebar ([77539f8](https://github.com/VoMinhKhoii/Nham/commit/77539f86631f2a3a012d48dca8744519c79dfada))
* **mobile:** scaffold Expo app with Supabase auth + REST client ([95a145e](https://github.com/VoMinhKhoii/Nham/commit/95a145e5f3fec0f002edf0910e98b8dc4f42bac7))
* **mobile:** wire i18n via use-intl + shared message catalogs ([e414479](https://github.com/VoMinhKhoii/Nham/commit/e414479edcb67f231bf013697eff536824503382))
* under-logged day handling, logging warnings, and settings rework ([e8feacc](https://github.com/VoMinhKhoii/Nham/commit/e8feacc209b6284e79555fef6767eb24ce8a3b74))


### Bug Fixes

* **dashboard:** prevent crash when weight input has a numeric default ([4fd722b](https://github.com/VoMinhKhoii/Nham/commit/4fd722be73461e9335d93bcdcd082e51c8c85063))
* **dashboard:** prevent crash when weight input has a numeric default ([10f6f18](https://github.com/VoMinhKhoii/Nham/commit/10f6f18e304b33a363a65601186e505251c0f819))
* **groups:** add retryable error states and clearer auth/empty copy ([33bb9e3](https://github.com/VoMinhKhoii/Nham/commit/33bb9e304bf20d221b6e4aaa59f64f0c2080b084))
* **groups:** address CodeRabbit review on the Circle layer ([d096592](https://github.com/VoMinhKhoii/Nham/commit/d0965923509516db44bc480d6014af2d46364be1))
* **groups:** drop the @ prefix from circle labels ([79e0bdf](https://github.com/VoMinhKhoii/Nham/commit/79e0bdf1cb8bf2a0d402f23daec35600453c9b0f))
* **groups:** harden acceptInvite, normalize ids, fan out re-shares ([f30a1f4](https://github.com/VoMinhKhoii/Nham/commit/f30a1f4dce42e82a0193bbcbb797e9b3c4c4d8ed))
* **groups:** render the Macro Card (Satori display:flex on multi-child node) ([76cba9e](https://github.com/VoMinhKhoii/Nham/commit/76cba9ed86302deba913c97e6d95d83ad936e626))
* **groups:** seed the share toggle from real server state ([5eaf7f8](https://github.com/VoMinhKhoii/Nham/commit/5eaf7f8297db3565c005b4f9bb4b9f9ca557f46d))
* **groups:** tighten feed cache key, handle constant, RLS doc, request toast ([4dce2a6](https://github.com/VoMinhKhoii/Nham/commit/4dce2a6a9cec523b5dd8250b8878a18287865973))
* **logging:** confirm server-loaded pending meals and survive malformed rows ([d700dd9](https://github.com/VoMinhKhoii/Nham/commit/d700dd9906afdc2ae777af592026fcd53281c723))
* **logging:** confirm server-loaded pending meals and survive malformed rows ([0912056](https://github.com/VoMinhKhoii/Nham/commit/0912056a433bc9ad5015be39257cce22e8bff55a))
* **logging:** guard double-submit and clarify optimistic seed comment ([ae4390e](https://github.com/VoMinhKhoii/Nham/commit/ae4390e7181e86dff343075bf3668475fbbbba4e))
* **logging:** keep calorie ring in sync after saving the first meal ([0d3c72e](https://github.com/VoMinhKhoii/Nham/commit/0d3c72eaca98196fec8e8519c4b9e8ae072aeffa))
* **mobile:** address CodeRabbit review findings on [#139](https://github.com/VoMinhKhoii/Nham/issues/139) ([f5080e6](https://github.com/VoMinhKhoii/Nham/commit/f5080e683b60615b95f3052add972876749d3343))
* **mobile:** full-width timeline strip on expand + input clears home indicator ([98d0dc1](https://github.com/VoMinhKhoii/Nham/commit/98d0dc11729e98868051386098d8ec22e6b1130d))
* **mobile:** interaction + sizing fidelity pass across nutrition/dashboard/logging ([0aed0f9](https://github.com/VoMinhKhoii/Nham/commit/0aed0f965a6f9ef2aa3666c337ae74bdf81211a4))
* **mobile:** route to /logging after email sign-in ([0a3ec2c](https://github.com/VoMinhKhoii/Nham/commit/0a3ec2c760eaded972b096683fd56b15c6e199f6))
* **mobile:** tap-outside collapses the expanded timeline strip ([5b58fba](https://github.com/VoMinhKhoii/Nham/commit/5b58fba766f569b783bc09cefddf41d58551a39d))
* **mobile:** use explicit insets for timeline collapse scrim (RN 0.85 lacks StyleSheet.absoluteFillObject typing) ([dfed72b](https://github.com/VoMinhKhoii/Nham/commit/dfed72bbc5803f0110312cedf89da3b87611c10b))


### Performance

* **groups:** index friendship reverse lookups and the meal-share feed scan ([0522b2b](https://github.com/VoMinhKhoii/Nham/commit/0522b2b3a9e851f5d1288a802dc4a6e092a29fd0))


### Refactor

* **groups:** extract shared readJsonBody route helper ([0422549](https://github.com/VoMinhKhoii/Nham/commit/0422549758b3bbb9d7cbe44949cb10ef5da18ca1))
* **groups:** share readJsonBody and safeNextPath helpers ([775d03d](https://github.com/VoMinhKhoii/Nham/commit/775d03d215c435eb2842fb61869d240b0ba76316))


### Documentation

* **agents:** record Satori OG gotchas and the link-invite decision ([acf89f4](https://github.com/VoMinhKhoii/Nham/commit/acf89f450d562a415ba3a1fcaedda0f393d43357))
* **agents:** require /nham-design for any UI or design work ([c7b7d87](https://github.com/VoMinhKhoii/Nham/commit/c7b7d87cbe01c84194c25b5d39f767efee12aaa2))
* **groups:** add decision record and build plan ([16680c6](https://github.com/VoMinhKhoii/Nham/commit/16680c63bc99620610298896084164d878ba0661))
* **mobile:** add verified React Native / Expo port plan ([992d9c2](https://github.com/VoMinhKhoii/Nham/commit/992d9c2667d3724fa86a5b7246b4377e8d39688f))

## [1.1.0](https://github.com/VoMinhKhoii/Nham/compare/v1.0.1...v1.1.0) (2026-05-27)


### Features

* **log:** demote Confirm to ghost style while editing + debounce taps ([ef27782](https://github.com/VoMinhKhoii/Nham/commit/ef277827e732f154d6c171a25e3c3d2a3506be59))
* **log:** mobile layout & typography fixes ([#123](https://github.com/VoMinhKhoii/Nham/issues/123)) ([51c5480](https://github.com/VoMinhKhoii/Nham/commit/51c54807ed47c5db09c890a50d59553dc55c80b0))
* **nutrition:** exclude under-logged days from long-span metrics ([68bc85a](https://github.com/VoMinhKhoii/Nham/commit/68bc85a1726096f15985b8d8f03061d0dbb8c06b))
* **settings:** tabbed profile sections, two-level nav, clearer targets ([fc51b1f](https://github.com/VoMinhKhoii/Nham/commit/fc51b1f928427d19920b99ceac32428cc7f0111c))


### Bug Fixes

* accept comma decimal input on iOS and validate body metrics ([c517702](https://github.com/VoMinhKhoii/Nham/commit/c517702954708c1caca5f184e61f8af12d137bd5))
* **auth:** persist iOS home-screen sessions ([#121](https://github.com/VoMinhKhoii/Nham/issues/121)) ([b8d0d8b](https://github.com/VoMinhKhoii/Nham/commit/b8d0d8ba7737f19681a4d0f4741f884df245bf67))
* **ci:** disable Biome formatter for package.json ([#118](https://github.com/VoMinhKhoii/Nham/issues/118)) ([8da8c9a](https://github.com/VoMinhKhoii/Nham/commit/8da8c9af93b083a93401ad2159cadfea28fe88f3))
* **ci:** match biome 2.4.2 formatter for app/globals.css ([10c26d8](https://github.com/VoMinhKhoii/Nham/commit/10c26d8941e9cf4d438142634ea78a427a4ad87e))
* **dashboard:** render and polish the weight trend chart ([#124](https://github.com/VoMinhKhoii/Nham/issues/124)) ([f1c2988](https://github.com/VoMinhKhoii/Nham/commit/f1c298883bc680e2d1d6805bafc80322f1aecf1b))
* **deps:** patch security advisories and sync bun.lock ([cc90d11](https://github.com/VoMinhKhoii/Nham/commit/cc90d113c2c08c12fad195f14c31720513641781))
* **log:** enforce MIN_DISH_GRAMS floor in applyQuantityChange for g/ml ([96e9cc9](https://github.com/VoMinhKhoii/Nham/commit/96e9cc904c54fc4b8dccdab2680df5851ad2eb65))
* **log:** keep one stable key for saved meal card to kill the re-fade ([5f77171](https://github.com/VoMinhKhoii/Nham/commit/5f77171fdc604c5adb4fc01a2090e997d6f78111))
* **log:** persist meal card edits and drop the extra save step ([a280049](https://github.com/VoMinhKhoii/Nham/commit/a2800498a289647b48dbc6c291c456ffe3d5e02d))
* **log:** reflect edited quantities in optimistic meal card ([c01b52f](https://github.com/VoMinhKhoii/Nham/commit/c01b52f15df5c10b5fd1c5c8d26b645986de3bb5))
* **log:** stop saved meal card from re-fading after confirm ([9e5fce8](https://github.com/VoMinhKhoii/Nham/commit/9e5fce8d7410de5960fdde4177c9e5515cb62781))
* **mobile:** scope zoom-prevention rule to text-entry inputs ([6a1b5da](https://github.com/VoMinhKhoii/Nham/commit/6a1b5dac4fa8b076bf385a8df7476f49faad526f))
* **mobile:** stop input focus auto-zoom on iOS/Android ([e83020b](https://github.com/VoMinhKhoii/Nham/commit/e83020be0a68093d3c7ddc2a0011e303195749a0))
* **settings:** address pre-PR review — a11y, validation gate, contrast ([797fc9f](https://github.com/VoMinhKhoii/Nham/commit/797fc9fdecb7094a3d09ea0210a5f8ba52ab0f6b))
* **settings:** give medium/small screens room to breathe ([4de1126](https://github.com/VoMinhKhoii/Nham/commit/4de1126c21e8a4a0325d80d753c2d5842fe59d57))
* **settings:** stop horizontal overflow, pin save bar, polish nav + mobile ([55ae6c9](https://github.com/VoMinhKhoii/Nham/commit/55ae6c968e9e28bd76d7e08346cc87a66f61418e))


### Performance

* **ai:** cut v2 matching latency from 13-15s to ~2-3s warm ([#120](https://github.com/VoMinhKhoii/Nham/issues/120)) ([0256bf3](https://github.com/VoMinhKhoii/Nham/commit/0256bf3a705c0a7228ec033e07ec5f84f71f72ec))
* **ai:** pre-warm matching caches at boot + phase timings ([#122](https://github.com/VoMinhKhoii/Nham/issues/122)) ([c346f0d](https://github.com/VoMinhKhoii/Nham/commit/c346f0ddb1dd7b8056c54b30faee302f3a166eb2))


### Refactor

* **log:** address pre-PR review findings on meal-card edit ([c8c374d](https://github.com/VoMinhKhoii/Nham/commit/c8c374d69483800f771dae805790149adc27c998))


### Documentation

* **agents:** add release-please version bumping rule of thumb ([#115](https://github.com/VoMinhKhoii/Nham/issues/115)) ([14b051f](https://github.com/VoMinhKhoii/Nham/commit/14b051f927d9125d6dea7752e1510a3b90a12df9))

## [1.0.1](https://github.com/VoMinhKhoii/Nham/compare/v1.0.0...v1.0.1) (2026-05-21)


### Bug Fixes

* **ci:** restore single-line array formatting in package.json ([#116](https://github.com/VoMinhKhoii/Nham/issues/116)) ([2d0a37c](https://github.com/VoMinhKhoii/Nham/commit/2d0a37cc8cae196c864e1f35551fcf3140140f76))

## 1.0.0 (2026-05-21)


### Features

* **ai:** honor user-typed weight basis and prep modifiers in macros ([04be548](https://github.com/VoMinhKhoii/Nham/commit/04be5489d7b09bceb96445a744d9a1f9996e4e55))
* **ai:** make v2 default, fix streaming buffer, capitalize names, wire pipeline_runs ([4bce450](https://github.com/VoMinhKhoii/Nham/commit/4bce450951bf03023360f89fd388a84104387cae))
* **ai:** pipeline v2 — pure-decompose Call 1 + CRAG-grounded Call 2 ([7aa67a9](https://github.com/VoMinhKhoii/Nham/commit/7aa67a9d3219c121fbe2a1df040cbb6e53ebfb15))
* **ai:** scaffold pipeline v2 (pure decompose + grounded estimation + CRAG) ([3da1790](https://github.com/VoMinhKhoii/Nham/commit/3da179056486f52d44c5668f854486ab17b78593))
* **ai:** v2 incremental streaming + slim Call 1 user_context + dispatch log ([5c030e0](https://github.com/VoMinhKhoii/Nham/commit/5c030e0627f882d1bdeb19652189e656af29bae4))
* **ai:** v2 stage logs + language guard + chunk-count probe (parity with v1) ([602709c](https://github.com/VoMinhKhoii/Nham/commit/602709cb79753ba59e3fb165339c734bb550d5ae))
* **ai:** wire v2 pipeline (top-K matching, CRAG bridge, orchestrator dispatch) ([eeb13ee](https://github.com/VoMinhKhoii/Nham/commit/eeb13ee3fec76005fe0866256dc3dec463ca3d4c))


### Bug Fixes

* address CodeRabbit review comments on PR [#112](https://github.com/VoMinhKhoii/Nham/issues/112) ([893a6c3](https://github.com/VoMinhKhoii/Nham/commit/893a6c310761646e49c81978c8295837f989480c))
* **ai:** post-review hardening + drop v2- prefix + admin pipeline-version badge ([eb94c6a](https://github.com/VoMinhKhoii/Nham/commit/eb94c6af50b3a910485828bc5e7b5d67a817ace2))
* correct contact email in LICENSE and SECURITY ([91ac6d1](https://github.com/VoMinhKhoii/Nham/commit/91ac6d199a2197ed2b4c10c2c12e3779636ab9b0))


### Documentation

* **agents:** add branch naming convention (type/short-slug) ([5b8550a](https://github.com/VoMinhKhoii/Nham/commit/5b8550aad39ca921a7faa38940ad894d427cc024))

## Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and the project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

This file is maintained automatically by [release-please](https://github.com/googleapis/release-please).
New entries are generated from [Conventional Commit](https://www.conventionalcommits.org/) messages on `main`.
