# Marketing

**Related:** [analytics.md](./analytics.md) · [seo.md](./seo.md) · [aeo.md](./aeo.md) · [roadmap.md](./roadmap.md) · [product-ux.md](./product-ux.md) · [security.md](./security.md) · issue #213 · issue #211 · issue #212 · issue #175 · issue #214

**Status:** planned 2026-11-27. Stage 0 began on 2026-12-24: the post bank is written, the weekly log is started ([marketing-log.md](./marketing-log.md)) and the link previews are checked. Invite codes are made in labeled batches since 2026-12-23. The work is tracked in #213.

How LingoBlack gets in front of the people it is built for, online and offline, at a budget that starts at 0 USD. Covers the audience, the channels and what each costs, what gets posted, when to hire an expert and for what, and how every method is measured.

Sources are cited in the text as (Author, Year) and listed in full under References.

---

## Decision

| Question | Answer |
| --- | --- |
| Who we want to reach | First, serious adult language learners, 18 to 35. Second, developers and employers, education companies first, who care how LingoBlack was built |
| Main channels | **X and LinkedIn.** The owner posts as himself, in the first person |
| Reddit and Discord | A small, steady dose: answer questions as a learner, mention LingoBlack rarely. Not a main channel |
| Facebook, Instagram, TikTok, YouTube | Not used for now (see Not using, and why) |
| Offline | Language exchange meetups, printed mnemonic cards with a QR code, class packs for teachers, and a short talk |
| Out of the box | The handout teaches a word, invite codes are the campaign unit, and a free Anki deck carries LingoBlack's mnemonics to Anki's own users |
| Experts | Free mentoring first (SCORE). Then one paid consultation and one fixed-price plan review, on Upwork. **Experts are hired to advise, never to post as LingoBlack** |
| Never | Paid ads for now, ad pixels, bought followers or votes, and posts by anyone paid who doesn't say so |
| Measuring | UTM tags on every link, PostHog (#211), Search Console (#212), invite batches, and a weekly log. Success is learners who finish a session, not followers |
| Cost | 0 USD to start. About 22 USD for the first print run. About 64 to 330 USD for the expert review, only when the owner approves it |

---

## Where LingoBlack stands today

Four facts shape the order of this plan. Each one is a gate.

| Fact | What it blocks | Cleared by |
| --- | --- | --- |
| Nothing is measured. There is no analytics yet | Any campaign. A post that can't be measured can't be judged | #211 |
| A shared link shows a blank card. Link previews read the first HTML, and LingoBlack's has no title, description or image ([seo.md](./seo.md)). Checked again on 2026-12-24: a card now shows ([Link previews](#link-previews-checked-2026-12-24)) | Any post that carries a link | #212, Stage 1 for a default card, Stage 2 for one per page |
| The address is `lingoblack.com` since the move on 2026-11-29 ([rebranding/decision.md](./rebranding/decision.md#how-the-move-was-done)); the old `workers.dev` one is gone | Anything printed, any listing, any handle that is hard to rename | Cleared: the domain was bought on 2026-11-28, and the move was live on 2026-11-29 (#215) |
| Sign-up is invite-only (#191) | Launch sites that expect anyone to be able to try the product | Opening sign-up, which waits for #193 |

So marketing starts quietly. Posts that stand on their own can begin now. Posts that send people to LingoBlack wait for the first two gates. Print and listings wait for the third. Launch sites wait for the fourth.

---

## Audience

### A. Learners (primary)

[product.md](./product.md) names them: motivated, independent adult language learners, polyglots and exam students, 18 to 35, tech-literate, many of them students or young professionals in tech and international business. Its persona, Alex, is a 26 year old junior software engineer who loved old Memrise's mems, finds Duolingo too slow and Anki complicated and boring.

Why LingoBlack appeals to them: it puts a mnemonic on every word and schedules reviews with FSRS, in a browser, with nothing to set up. [seo.md](./seo.md) found that people still search for exactly this ("app like old memrise", "anki alternative for language learning").

### B. Developers and employers (secondary)

LingoBlack is also the owner's strongest piece of work, built in public. The people it appeals to on that side are developers, engineering managers and product teams that build with TypeScript, React and edge platforms such as Cloudflare Workers. They don't want a vocabulary app. They want to see how one person planned, built, secured and shipped one.

The employers to aim at are **education companies**: language learning and edtech (the owner's choice, 2026-12-23). They are the ones for whom the subject counts as much as the code. So a post for them shows a learning decision and how it was built, such as why a missed word comes back in the same session, or how FSRS picks the day a word returns.

This audience matters for channel choice. Writing about how LingoBlack is built reaches audience B directly and audience A indirectly, because the persona in [product.md](./product.md), Alex, is a developer too.

### Where they are

Share of US adults who say they ever use each platform (Pew Research Center, 2026):

| Platform | All adults | Ages 18 to 29 | Ages 30 to 49 | College graduates |
| --- | --- | --- | --- | --- |
| YouTube | 84% | 95% | 91% | Not recorded here |
| Facebook | 70% | 69% | 78% | Not recorded here |
| Instagram | 51% | 79% | 64% | Not recorded here |
| LinkedIn | 31% | 41% | 37% | 51% |
| Reddit | 25% | 40% | 35% | 36% |
| X | 18% | 31% | 20% | 22% |

Pew does not track Discord. LinkedIn and Reddit both skew toward higher incomes: 45% and 36% of adults in households earning 100,000 USD or more use them. X skews male (23% of men, 14% of women) and fell from 21% of adults in 2025 to 18% in 2026.

---

## Methodology: how the channels were chosen

### 1. Start from the audience, then from the owner

Two questions decide a channel: is the audience there, and will the owner keep showing up? A channel that fails the second question fails, however large it is. The owner is one person, a developer and not a marketer, and prefers X and LinkedIn to Facebook and Instagram, with Reddit last.

### 2. Keep a channel only if it passes five rules

1. **Free to start.** The budget is 0 USD. A method with a cost says what it is and waits for approval.
2. **The audience is already there.** LingoBlack goes to learners. It does not try to gather them somewhere new.
3. **Sustainable for one person.** About three and a half hours a week in total.
4. **Measurable without a pixel.** Every link carries UTM tags. No platform tracking script goes on the site, because [analytics.md](./analytics.md) and the Privacy Policy promise no cookies from other companies.
5. **Honest.** No bought followers, votes or reviews. Anyone paid to talk about LingoBlack says so.

### 3. Collect the evidence

| Source | What it gave |
| --- | --- |
| The two assigned readings (Pozin, 2012; Singh, 2026) | The standard list of methods, to test against the rules |
| Pew Research Center's 2026 fact sheet | Who uses which platform |
| Each platform's own help and policy pages | Costs, rules on self-promotion, rules on fake engagement |
| Fiverr and Upwork help centers | Fees, protections, rate ranges |
| The FTC | What is illegal to buy, and when a paid post must say so |
| Vendor pricing pages, read 2026-11-27 | Print and event costs |
| [seo.md](./seo.md) and [analytics.md](./analytics.md) | What searchers want, and what can be measured |

### What the evidence showed

- **The assigned readings are half paid.** Pozin's (2012) ten methods include pay-per-click ads, retargeting and Facebook ads. Retargeting needs a tracking cookie, which LingoBlack has ruled out. What survives the rules is search, blogging and guest posts, video, word of mouth in forums, social media and PR. Singh's (2026) low-budget advice is closer to this plan: free social posting, free directories, helpful answers in niche communities, and adding value before sharing a link.
- **By size alone, the owner's preferred channels lose.** Among 18 to 29 year olds, Instagram reaches 79% and Facebook 69%, against 41% for LinkedIn and 31% for X (Pew Research Center, 2026). This plan does not pretend otherwise.
- **Size is not reach.** A brand page reaches a small part of its own followers: about 3.2% per post on Instagram and 1.25% on Facebook in August 2026, by one benchmark (Cucu, 2026). That study's own numbers disagree with each other in places, so it is weak evidence, but the direction matches what the platforms have become: pay to be seen.
- **LinkedIn fits both audiences.** Half of US college graduates use it (Pew Research Center, 2026), it is where audience B looks, and LinkedIn's own guidance says Pages that post weekly see twice the engagement (LinkedIn, n.d.-b).
- **X is the smallest and is shrinking, and it is still worth it.** Short text posts suit a mnemonic, which is a few sentences. The owner will post there every week, which rule 3 puts above raw size. Whether language learners on X respond is an assumption to test, not a finding.
- **Reddit is where the proposal says the audience is.** It also reaches 40% of 18 to 29 year olds (Pew Research Center, 2026), and [seo.md](./seo.md) found learners add "reddit" to their searches. The owner likes it least. The answer is a small, rule-bound dose, not zero.
- **Links are a weak post on every platform.** X's head of product said in 2025 that links are not pushed down but do draw less engagement (Bier, 2025), and outside analyses still report fewer views for link posts (Rijo, 2026). So the content has to be worth reading without a click.
- **People trust people.** In Nielsen's (2021) study, 88% of respondents trusted recommendations from people they know more than any other channel. That is the case for meetups, class packs and invites.
- **Most "launch" sites assume anyone can try the product.** Hacker News asks that a Show HN be something people can play with, ideally with no sign-up in the way (Y Combinator, n.d.). LingoBlack is invite-only, so those wait.

---

## Channels

Costs are in USD. "Time" is the owner's time each week unless it says otherwise.

| Method | Kind | Cost | Resources | Why it fits the audience |
| --- | --- | --- | --- | --- |
| X, personal account | Online | 0 | 2 hours a week | Short text suits a mnemonic. Developers and learners both post there |
| LinkedIn, personal profile and a free Page | Online | 0 | 1 hour a week | College graduates and young professionals. The place audience B looks |
| Reddit and Discord, as a learner | Online | 0 | 30 minutes a week | Where the proposal says learners gather |
| Technical posts on DEV | Online | 0 | 3 hours a post, monthly | Audience B, and the developer who is also a learner |
| AlternativeTo listing | Online | 0, with an optional paid fast track | 1 hour, once | Learners comparing Memrise and Anki alternatives |
| Show HN and Product Hunt | Online | 0 | A day each, once | Early adopters in tech. Waits for open sign-up |
| Free Anki deck on AnkiWeb | Online, out of the box | 0 | 1 to 2 days of development, once | The frustrated Anki user, inside Anki |
| Mnemonic challenge | Online, out of the box | 0 | Part of the X time | Brings back the "mems" the old-Memrise learner misses |
| Language exchange meetups | Offline | 0 to attend | One evening a month | Motivated learners, in person |
| Mnemonic cards with a QR code | Offline, out of the box | About 22 for 100 | 2 hours to design, once | A handout a learner keeps, because it teaches a word |
| Class packs for teachers | Offline and email | 0 | 2 hours to write, then 15 minutes each | Exam students and university learners |
| A short talk | Offline | 0 locally | 1 day to prepare | Polyglots at a language event, developers at a local meetup |
| Developers who find the repository on GitHub | Online | 0 | Already there | Word of mouth, and audience B |
| Free mentoring (SCORE) | Expert | 0 | 1 hour a month | Fixes the real gap: the owner is not a marketer |
| Paid consultation and plan review | Expert | About 64 to 330, once | See Hiring an expert | The same |

### X

- **Account.** The owner's own, not a brand account. People follow people, and a paid poster would have to disclose anyway (see Hiring an expert).
- **What goes out.** Three posts a week from the content pillars below, and ten minutes a day replying in conversations about vocabulary, mnemonics and spaced repetition.
- **Links.** Most posts carry none. The mnemonic is the post. The link to LingoBlack lives in the profile and in about one post in five, with UTM tags.
- **Cost.** 0 USD. X Premium runs 3, 8 or 40 USD a month in the US, and its paid tiers move replies up the order (X Corp., n.d.-a). That is a possible first paid step later, not now.
- **Rules.** X bans trading engagement and paying others to inflate likes, reposts or follows (X Corp., 2025).

### LinkedIn

- **Profile first.** One post a week from the owner's profile: what was built, what went wrong, what the research found. The research notes at the tag [`capstone-final`](https://github.com/hereisphil/lingoblack/tree/capstone-final/docs/capstone/research) and the decisions in `docs/` are a ready supply.
- **A free Page.** A LinkedIn Page costs nothing to create (LinkedIn, n.d.-a). It gives the product a home that the profile can point to. It is made once the handle is checked and the rename has shipped (#215).
- **Cadence.** Weekly, which is the point where LinkedIn's guidance reports the engagement lift (LinkedIn, n.d.-b).
- **Rules.** LinkedIn's policies forbid artificially increasing engagement, which includes agreeing in advance to like or share each other's posts (LinkedIn, n.d.-d).

### Reddit and Discord, in a small dose

- **Role.** Listening post first. The questions learners ask there become posts, guides and course ideas.
- **How.** Two helpful comments a week, as a learner. LingoBlack is mentioned only when it answers the question, and the owner says he builds it.
- **Limits.** Reddit's own guidance points to one self-promoting submission in ten as a rule of thumb, asks businesses to think about how often they post, and leaves the final say to each community's moderators (Reddit, 2026-b, 2026-c). Vote manipulation and asking for votes are banned (Reddit, 2026-a). Each community's rules get read first.
- **Discord.** The same approach in existing language servers. LingoBlack's own server waits: Discord only lists a server in discovery once it has 1,000 members and is 8 weeks old (Discord, n.d.).

### Launch and listing sites

| Site | Rule that matters | When |
| --- | --- | --- |
| AlternativeTo | Free to suggest an app. Approval is at the admins' discretion and the queue is usually months long, with an optional paid fast track (AlternativeTo, 2026). Its FAQ says an app in closed or early access is not accepted (AlternativeTo, n.d.), and LingoBlack is invite-only, so read [seo.md](./seo.md#off-the-site) before submitting | Submit the week the domain is live, because of the queue |
| Show HN | Must be something people can try, ideally with no sign-up, and friends must not be asked to upvote (Y Combinator, n.d.) | After open sign-up, which waits for #193 |
| Product Hunt | Free. A maker launches their own product from a personal account. Asking for upvotes is against the rules, asking for feedback is not (Product Hunt, n.d.-a, n.d.-b) | After open sign-up |
| DEV | Posts can name a canonical URL, so a cross-post credits the original (DEV Community, n.d.) | From the first technical post |
| BetaList | Every submission is now paid, and it needs a custom domain (BetaList, n.d.) | Skipped |

### Offline

- **Language exchange meetups.** Meetup lists 1,275 language exchange groups worldwide and 496 language and culture groups in the US (Meetup, n.d.-b, n.d.-c). Mundo Lingo runs free weekly socials in 24 cities, New York and San Francisco among them (Mundo Lingo, n.d.). The owner attends as a learner, once a month, and talks about mnemonics when the subject comes up. Individual groups may charge a fee.
- **Organizing a group is not planned.** Meetup's organizer plans start at 29.99 USD a month. A free Starter plan exists for first-time organizers, capped at two in-person events a month and ten attendees (Meetup, n.d.-a, n.d.-d).
- **Class packs.** A one-page email to a language instructor or a university language resource center: what LingoBlack is, a link to the public course page, and a batch of invite codes for one class. Such centers do publish lists of vocabulary tools. The University of Michigan's names Quizlet, Memrise, Anki and Brainscape (University of Michigan Language Resource Center, n.d.). That is one example, not proof that most do.
- **A short talk.** "How to write a mnemonic that sticks", five minutes. The Polyglot Gathering lets attendees give lightning talks (Polyglot Gathering, 2026). Its 2027 dates were not announced when this was written. A local developer meetup takes the technical version, on FSRS and building at the edge, for audience B.
- **Flyers and stickers.** Low priority. Fifty color flyers cost 39.99 USD at FedEx Office and fifty 2 inch stickers 36 USD at StickerApp (FedEx Office, n.d.; StickerApp, n.d.). Boards need permission: a library may offer a board but does not have to (American Library Association, 2025), and posting in public may be against a city's rules (Hsu, 2019).

### Out of the box

1. **The handout teaches a word.** A business card with one word and its mnemonic story on the front, and a QR code on the back. People throw away ads and keep things that are useful. This is guerrilla marketing in Levinson's (1984) sense: low cost, unconventional, built on time and imagination instead of budget. 100 standard cards cost 14.99 USD plus 6.99 USD shipping at Vistaprint (Vistaprint, n.d.). The QR code is a **static** one, which is free and never expires (QRCode Monkey, n.d.). Dynamic codes run through the vendor's servers and stop working when a trial or subscription ends (QR Code Generator, 2026). A static code prints the address forever, so cards wait for the real domain.
2. **Invite codes are the campaign unit.** Sign-up needs a code today. That is a constraint and also a tool: scarcity made Gmail invitations something people wanted and traded in 2004 (Liedtke, 2024). Codes are made in batches, one batch per channel (a meetup, a class, an X thread), so each channel's sign-ups can be counted (see Measuring results). A card has a blank line for a handwritten code.
3. **Learners invite learners.** Later, each learner gets a few codes to give away. Dropbox's founder reported that its referral program permanently raised sign-ups by 60% (Houston, 2010). That is the founder's own figure and was never audited, so it is a reason to try, not a forecast.
4. **A free Anki deck.** LingoBlack's course content is licensed CC BY 4.0. A Spanish Starter deck on AnkiWeb, with every mnemonic story included, puts LingoBlack's best content inside the tool the "frustrated Anki user" already has open. AnkiWeb is free to share on (AnkiWeb, 2018), and its developer has said a deck's description may link to the author's website (dae, 2020). A deck with very few downloads after three months can be removed.
5. **The mnemonic challenge.** Once a week on X: one hard word, and an open call for the best mnemonic. The winner goes into the course with credit. It rehearses the community feature (#187) before it is built.

### Not using, and why

| Method | Why not |
| --- | --- |
| Facebook and Instagram | Large, but a brand's posts reach few of its followers without paying (Cucu, 2026), every Instagram post needs a designed image or video, and the owner won't keep them up. A channel that goes quiet is worse than no channel |
| TikTok and YouTube | YouTube reaches 95% of 18 to 29 year olds (Pew Research Center, 2026). Video is also the most expensive content to make well. Revisit when there is budget to hire an editor |
| Paid ads | 0 USD budget. LinkedIn asks for at least 10 USD a day and 100 USD over a new campaign's life, Reddit for 5 USD a day, and X has no minimum (LinkedIn, n.d.-c; Reddit, n.d.; X Corp., n.d.-b). Paying for visits to an app people can't join yet buys nothing |
| Ad pixels and retargeting | They set other companies' cookies. That breaks the Privacy Policy and brings back the cookie banner ([analytics.md](./analytics.md)) |
| Email newsletter | Needs a mailing-list service, and collects more personal data. The domain is there since 2026-11-28. Later |
| Paid creators | A rough benchmark puts a small creator's median fee near 134 USD a post (Cozma, 2026), and anything of value given for a mention must be disclosed (Federal Trade Commission, 2019). Later, if at all |
| Bought followers, likes, votes or reviews | Illegal and banned everywhere (see Hiring an expert) |

---

## Content

### Four pillars

| Pillar | Example | Audience | Where |
| --- | --- | --- | --- |
| **Word of the week** | One word from a course with its mnemonic story. LingoBlack has 258 today | A | X, cards |
| **Building in public** | "Every page on my site answered with the same 4,249 bytes. Here is what I learned." | B, then A | X, LinkedIn, DEV |
| **The method** | What a mnemonic is, how FSRS decides when a word comes back. Points to the guides in [seo.md](./seo.md) | A | X, LinkedIn, Reddit answers |
| **Honest comparisons** | What old Memrise's mems were. Who should stay on Anki | A | X, LinkedIn, the `/alternatives` pages |

Building in public means documenting the work openly as it happens. The evidence that it grows a product is founder stories, not studies, and one known risk is an audience of other builders instead of customers (Dixon, 2026). For LingoBlack that risk is smaller than usual, because other builders are audience B.

### Weekly rhythm

| Channel | Each week | Time |
| --- | --- | --- |
| X | 3 posts, and 10 minutes of replies a day | 2 hours |
| LinkedIn | 1 post | 1 hour |
| Reddit and Discord | 2 helpful comments | 30 minutes |

One evening meetup and one DEV post a month sit on top of that.

### Rules for every post

1. **It stands on its own.** A reader gets something without clicking.
2. **Every link has UTM tags** (see Measuring results).
3. **No claim LingoBlack can't back.** The same rule as [seo.md](./seo.md): no "thousands of mnemonics" while there are two courses.
4. **Customer-facing copy has no em dashes.**
5. **The owner says he builds LingoBlack** whenever he recommends it. The FTC's guidance is that a connection to a company should be disclosed in the post itself, and a line in a profile is not enough (Federal Trade Commission, n.d.).
6. **Never ask for votes, likes or reposts.** It is against the rules of X, LinkedIn, Reddit, Hacker News and Product Hunt.

### The short format for X

**LingoBlack's one subject:** why words stick, and why they don't.

A **Word of the week** or **The method** post on X is built in three parts (#377):

1. **A first line** that names something the reader does, or believes, about learning words.
2. **The reason,** in plain words.
3. **What to do instead.**

Under five sentences, one idea, inside X's 280 characters, and no link in most posts. The rules above still apply.

It comes from two posts on X that the owner recorded in #377 and that were not opened again for this plan. Nikita Bier's advice (April 2025) is to pick the one subject you know best and post one unexpected insight from your own experience, in under five sentences. The Appliance Guy's post about the microwave door (December 2026) is the example of the three parts. One post that did well is a reason to try the format, not proof that it works, so it gets a test (see [Does the short format work?](#does-the-short-format-work)).

**A claim about memory needs a source somebody opened,** kept next to the draft, and the post says no more than the source does. Two limits on what may be said:

- **Not "you'll never forget it".** In the keyword study below, recall fell from 72% to 43% in about six weeks. The control group fell from 46% to 28%.
- **Not "mnemonics are the best way to study".** A large review rated the keyword mnemonic low, because it seems to help with a limited set of materials and over short periods, and rated practice testing and spaced practice high (Dunlosky et al., 2013, abstract only). That is the case for pairing a story with reviews, which is what LingoBlack does.

### The post bank

18 drafts, none posted. The plan asked for 16: twelve words of the week and four building-in-public posts. The two posts on the method came with #377 and are extra.

| Drafts | Pillar | Where | Format | Link |
| --- | --- | --- | --- | --- |
| 1 to 3 | Word of the week | X | Short | None |
| 4 and 5 | The method | X | Short | None |
| 6 to 11 | Word of the week | X | Short | None |
| 12 to 14 | Word of the week | X | The word and its story only | 14 has one |
| 15 to 18 | Building in public | LinkedIn | A few short paragraphs | 16 and 18 have one |

- **Twelve words, six from each course.** French Starter: le poulet, le fromage, la maison, la table, le livre, le frère. Spanish Starter: la escuela, el arroz, la manzana, el pescado, el perro, la noche. Each has a memory story in its course file, and the story in a post is that one.
- **Four weeks of the weekly rhythm is 12 posts on X and 4 on LinkedIn.** So the twelve words go to X, and the four building-in-public posts go to LinkedIn, one a week.
- **Three words stay out of the short format,** which the test in [Does the short format work?](#does-the-short-format-work) asks for.
- **Three posts carry a link,** each with its UTM tags. They wait for Stage 1. The other 15 can go out now.
- **A post with a link says the owner builds LingoBlack,** which is rule 5.
- **A fact about LingoBlack is one of the facts in [aeo.md](./aeo.md#one-set-of-facts):** free, an invite-only beta, 258 words, a memory story on 140 of them, no mobile app, and no mnemonics written by learners yet.

### First five drafts

Written 2026-12-23, not posted. They count toward the bank of 16 posts in #213. None of them says "I", because none rests on something the owner did. He can add a line of his own, and no draft makes one up for him. The stories are the ones in the course files, `apps/api/courses/`.

**1. Word of the week: le poulet** (French Starter)

> Stop reading "le poulet, chicken" and hoping it sticks. Nothing there ties the sound to the meaning. So picture a chicken getting hoisted up on a pulley: pulley, poulet.

- **Source:** Atkinson and Raugh (1975). Students who saw a sound-alike keyword and pictured it with the meaning scored 72% on 120 Russian words the day after the last lesson. Students who saw only the translation, and learned it however they liked, scored 46%.
- **Limit:** Russian, not French, and 52 students at one university. The post gives no number for this word.

**2. Word of the week: la escuela** (Spanish Starter)

> You don't need an English word that sounds exactly like the Spanish one. It only has to sound like part of it. For la escuela, the school, picture kids who squeal at recess.

- **Source:** Atkinson and Raugh (1975). Their keywords had to sound like some part of the foreign word, not all of it, and the method still beat the control group.
- **Limit:** the study did not compare close matches with loose ones, so the post doesn't say a loose one works as well.

**3. Word of the week: le fromage** (French Starter)

> You don't have to invent every memory trick yourself. In a test reported in 1975, students did a little better with sound-alike words they were given than with their own. So borrow this one for le fromage: the best cheese comes from Madge's farm.

- **Source:** Atkinson and Raugh (1975), in the discussion. Subjects did better on the words that came with a keyword than on the ones where they made up their own, and the difference was small.
- **Limit:** the authors describe that experiment without publishing its numbers, and later studies were not reviewed here. Keep "a little" and "in a test".

**4. The method: test yourself**

> Stop rereading words you already got right. In a 2008 study, students who kept being tested on those words remembered about 80% a week later. Students who only kept studying them remembered 36%. Cover the meaning and say it before you look.

- **Source:** Karpicke and Roediger (2008). Forty Swahili and English word pairs, with a final test one week later. The two groups that kept being tested recalled about 80%. The group that dropped a word from testing once it was recalled, and went on studying it, recalled 36%.
- **Limit:** one study, with college students.

**5. The method: leave a gap**

> Stop repeating a new word over and over in one go. A 2006 review looked at 271 comparisons of practice in one go against practice with gaps. The gaps won in all but 12. Say the word, learn something else, then come back to it.

- **Source:** Cepeda et al. (2006). Of 271 comparisons, 12 showed no effect or a negative effect from spacing, with the same study time on both sides.
- **Limit:** the review covers recall of verbal material in general, not only foreign words. It doesn't name one best gap, so the post doesn't either.

### Nine more words of the week

Written 2026-12-24, not posted. Drafts 6 to 11 use the short format, and 12 to 14 are the word and its story only. As in the first five, none says "I" about something the owner did, apart from the line in draft 14 that says he builds LingoBlack. Each claim about memory was checked on 2026-12-24 against the source named under it: the full text of Atkinson and Raugh (1975), and the abstract of Dunlosky et al. (2013).

**6. Word of the week: el arroz** (Spanish Starter)

> Finding an English word that sounds like the new one is only half a memory trick. The other half is a picture that ties the sound to the meaning. For el arroz, rice, don't stop at "arrows". See Cupid shoot arrows into a sack of rice.

- **Source:** Atkinson and Raugh (1975). The keyword method is a chain of two links: the foreign word to a keyword by sound, then the keyword to the meaning by a mental image.
- **Limit:** the post says what the method is. It does not say how much the picture adds, because this study did not test the sound without the picture against the two together.

**7. Word of the week: la manzana** (Spanish Starter)

> A memory story won't hold a word forever. In a 1975 study, students who learned words with one scored 72% the day after their lessons and 43% about six weeks later. So picture a man in a sauna munching an apple for la manzana. Then test yourself on it again.

- **Source:** Atkinson and Raugh (1975). The keyword group scored 72% on the test the day after the last lesson and 43% on a surprise test 30 to 60 days after the start, 43 days on average. The control group fell from 46% to 28%.
- **Limit:** nobody reviewed the words between the two tests, so the fall says what happens with no review. The study did not test whether another test stops it. Draft 4 has the source for that.

**8. Word of the week: el pescado** (Spanish Starter)

> You won't need the story every time you want the word. The researchers who tested the keyword method called it a crutch: it gets you to the meaning while the word and its meaning join up directly. For el pescado, fish, a pesky cod, oh no, steals your bait.

- **Source:** Atkinson and Raugh (1975), in the discussion. With practice a direct link forms between the foreign word and its translation, and the chain through the keyword is "a crutch" while that link is learned.
- **Limit:** this is the authors' account of their results, drawn from a theory by Atkinson and Wescourt (1974). This study did not measure it, so the post says "called it" and gives no number.

**9. Word of the week: le livre** (French Starter)

> A memory trick is not a study plan. A 2013 review of study techniques rated the keyword trick low, and rated testing yourself and spreading practice out high. So picture a whole book about the liver for le livre, then quiz yourself on it over several days.

- **Source:** Dunlosky et al. (2013), abstract only. Practice testing and distributed practice were rated high. The keyword mnemonic was rated low, because it seems to help with a limited set of materials and over short periods, and is hard to use in some settings.
- **Limit:** only the abstract was read. The review covers students' learning in general, not only foreign words, and it doesn't say how many days, so the post doesn't either.

**10. Word of the week: la maison** (French Starter)

> Stop learning "maison". Learn "la maison". The article carries the gender, and the words around a noun have to agree with it. So picture a mason building your house brick by brick, and say the "la" every time.

- **Source:** none needed. The post makes no claim about memory, only one about French grammar. Both courses show every noun with its article since #311 ([course-files.md](./course-files.md)).
- **Limit:** it doesn't say the article makes the word easier to remember.

**11. Word of the week: la table** (French Starter)

> Not every word needs a memory trick. In a test reported in 1975, students could ask for a sound-alike word. They asked 89% of the time, and said a few words stuck without one. La table is "table", said the French way, so save your stories for the words that slip.

- **Source:** Atkinson and Raugh (1975), in the discussion. In the free-choice procedure a keyword was requested 89% of the time when a word was first shown. Subjects reported that they usually wanted one, and that occasional words could be learned at once without it.
- **Limit:** the 89% is for the first time a word was shown, and the experiment is one the authors describe from a paper that was still in press. Keep "in a test reported in 1975".

**12. Word of the week: le frère** (French Starter)

> Le frère, brother. Your brother becomes a friar, and now everyone calls him Brother.

- **Source:** none needed. It is the word and its story, with no claim.

**13. Word of the week: la noche** (Spanish Starter)

> La noche, night. Late at night the fridge has no cheese left.

- **Source:** none needed. It is the word and its story, with no claim.

**14. Word of the week: el perro** (Spanish Starter)

> El perro, dog. Your dog chews up a pair o' shoes.
>
> It's from Spanish Starter, one of the two courses in LingoBlack, the free vocabulary app I build. Sign-up needs an invite code for now, and anyone can read the course: `https://lingoblack.com/courses/spanish-starter?utm_source=x&utm_medium=social&utm_campaign=word-of-the-week`

- **Source:** [aeo.md](./aeo.md#one-set-of-facts) for free, two courses and the invite code. The course page opens without an account.
- **Limit:** it has a link, so it waits for Stage 1. In X's compose box on 2026-12-24 a course page showed no card (see [Link previews](#link-previews-checked-2026-12-24)), so look at the draft before posting.

### Four building-in-public posts

Written 2026-12-24, not posted, for LinkedIn, one a week. They are in the first person, because each is about something the owner did, and the record of it is named under the draft. They make no claim about memory, so they cite no study. The owner should change any line that isn't how he would say it.

**15. Building in public: every page said the same thing**

> In November I asked my own site for seven things with curl: the home page, the course list, one course, robots.txt, the sitemap, the icon, and a page that doesn't exist.
>
> All seven answered 200 with the same 4,249 bytes. It was an empty shell that waits for JavaScript. A crawler, or the card under a shared link, saw the same title on every page, and no description or word of the courses.
>
> The cause was one line of configuration that answered every unknown address with the home page.
>
> Today each public page of LingoBlack answers with its own title and description, and the missing page answers 404.
>
> What I took from it: look at your site the way a crawler does, before any JavaScript runs. One curl command would have told me months earlier.

- **Source:** [seo.md](./seo.md#where-lingoblack-stands-today), measured 2026-11-27. The last claim was checked with `curl` on 2026-12-24: `/`, `/courses` and both course pages each answered with a different title, and `/this-page-does-not-exist` answered 404.
- **Limit:** "months earlier" is the owner's to keep or cut. The repository began in June 2026, and the measurement was in November.

**16. Building in public: the article is part of the word**

> I build LingoBlack, a vocabulary app. Last week I changed what counts as a right answer.
>
> Until then the French course taught "fromage". Now it teaches "le fromage", and the voice says the article too. The article is where the gender lives, and "fromage" alone leaves it out.
>
> So when a card asks for the word and you type "fromage", LingoBlack answers "Almost! Check the article." If you turned strict spelling on, it counts as missed and the word comes back.
>
> The small decisions took longer than the rule. "The cheese" has to count as "cheese". And a card that asks for the word can't show the gender first, or it gives the article away.
>
> Both courses work this way now, French and Spanish: `https://lingoblack.com/courses/french-starter?utm_source=linkedin&utm_medium=social&utm_campaign=build-in-public`

- **Source:** `CHANGELOG.md`, 23 December 2026, "Nouns carry their article" (#311), and [product-ux.md](./product-ux.md).
- **Limit:** "last week" is true only in the week after 2026-12-23, so change it on the day. It has a link, so it waits for Stage 1.

**17. Building in public: the label said something that wasn't true**

> My app had a heading above every memory story: "Community mnemonic".
>
> No learner has written one. I wrote them. Learners can't write or share their own in LingoBlack yet. It is the feature I most want to build, and it isn't built.
>
> I had written the label for the product I plan, and it sat in the product I have. So the heading is now "Mnemonic", and the dashboard says "Courses are word lists with memory tricks."
>
> If you build in public, read your own screens the way a stranger would. Whatever they say, a stranger will believe.

- **Source:** `CHANGELOG.md`, 22 December 2026, "The app no longer says its mnemonics come from other learners" (#187), and [aeo.md](./aeo.md#one-set-of-facts), "Not built yet".
- **Limit:** "I wrote them" is the owner's to confirm. The course files say "Written for LingoBlack" and name no author.

**18. Building in public: meet a word before you are tested on it**

> A decision in LingoBlack, the vocabulary app I build, that I would make again: a new word is never a test the first time you see it.
>
> You meet five new words, one card each: the word, its audio, the meaning, an example, and a memory story when the word has one. No questions yet.
>
> Then the five come back as tests, in a shuffled order. Miss one and it comes back later in the same round.
>
> Meeting a word saves nothing. The first rating the scheduler gets comes from your first real try at recalling the word, not from reading the answer. The scheduler is FSRS, the open algorithm Anki also ships.
>
> LingoBlack is free and in an invite-only beta: `https://lingoblack.com/?utm_source=linkedin&utm_medium=social&utm_campaign=build-in-public`

- **Source:** [product-ux.md](./product-ux.md#study-sessions), "A learn session teaches a word before it tests it" (#241), and [aeo.md](./aeo.md#one-set-of-facts) for the story on 140 of the 258 words, FSRS, free and the invite code.
- **Limit:** it says what the session does and why the owner built it so. It doesn't say this order makes words stick better, because no source for that was checked. It has a link, so it waits for Stage 1.

### A line for the profiles

**A suggestion, not done.** The profiles are the owner's, and nothing was edited. [aeo.md](./aeo.md#one-description-everywhere) says the short description goes on both, unchanged, so the line is that sentence with the owner in front:

```text
I build LingoBlack, a free web app for learning vocabulary with mnemonics
and spaced repetition. In an invite-only beta.
```

The link beside it is the home page with its tags, so profile visits show up by network: `https://lingoblack.com/?utm_source=x&utm_medium=social&utm_campaign=profile` on X, and the same with `utm_source=linkedin` on LinkedIn. `profile` is a new campaign value, added to the table under [UTM tags](#utm-tags) on 2026-12-24. Drop it there if the profile link should stay bare.

---

## Hiring an expert

The owner is a developer, not a marketer, and would rather pay for expertise than guess. This section is how to do that without wasting the first dollars.

### Hire for judgment, not for posting

An expert reviews this plan, sharpens the positioning, and teaches. An expert does not run LingoBlack's accounts. Three reasons:

1. **Disclosure.** Someone paid to post about a product has a connection that should be disclosed in every post, and the business is responsible for what others do on its behalf (Federal Trade Commission, n.d.). A feed of posts marked as ads is not what this audience follows.
2. **Voice.** The content pillars are first person. A hired manager can schedule them and can't live them.
3. **Timing.** Until the domain and open sign-up exist, a manager would be paid to send people to a waiting room.

### What can never be bought

Since October 21, 2024, an FTC rule makes it a violation to buy fake indicators of social media influence, such as followers or views from bots, for commercial purposes (Federal Trade Commission, 2024). Fiverr's standards ban services that create fake reviews or artificial engagement (Fiverr, 2026-c), and Upwork bans jobs for fake followers or fake reviews (Upwork, 2026-f). Any freelancer who offers them is disqualified on the spot.

### The order to hire in

| Step | What | Where | Cost |
| --- | --- | --- | --- |
| 1 | A volunteer mentor reads this plan | SCORE, whose mentoring is free for the life of a business (SCORE, n.d.). A Small Business Development Center offers no-cost consulting too (America's SBDC, n.d.) | 0 USD |
| 2 | A 30 minute paid consultation with a marketing strategist who has worked on consumer or education apps | Upwork | About 12 to 47 USD |
| 3 | A fixed-price review: critique this plan and write a 30 day content calendar for X and LinkedIn | Upwork | About 64 to 330 USD |
| 4 | One produced asset with a clear spec, such as a 30 second demo video | Fiverr | From about 70 USD plus fees, not verified |
| 5 | An ongoing social media manager | Not planned | 14 to 35 USD an hour |

How the estimates are built: Upwork's own cost pages put the median rate for marketing strategists at 20 to 60 USD an hour and for social media managers at 14 to 35 USD (Upwork, n.d.-a, n.d.-b). Step 3 assumes 3 to 5 hours. Upwork adds a 5% marketplace fee, or 3% for eligible US clients paying from a bank account (Upwork, 2026-e), and a one-time contract fee of 0.99 to 14.99 USD (Upwork, n.d.-c). A consultation is priced per 30 minutes by the freelancer (Upwork, 2026-b), so step 2 is an estimate from the hourly range.

### Why Upwork for advice and Fiverr for assets

- **Upwork** is built around a conversation and a contract. Money for a fixed-price milestone is held until the work is submitted, and the client can ask for changes before it is released (Upwork, 2026-a). Its badges mean something checkable: Top Rated is the top 10% with a Job Success Score of 90% or more, and Top Rated Plus is the top 3% (Upwork, 2026-d).
- **Fiverr** is built around a packaged product with a fixed price, which suits a video or an image with a clear spec. Buyers pay a 5.5% service fee, plus a small-order fee of 3.50 USD on orders under 200 USD (Fiverr, 2026-d). Another Fiverr help page gives that fee as 3.00 USD under 100 USD (Fiverr, 2026-a), so this plan budgets for the higher one. Fiverr Pro freelancers are vetted by Fiverr (Fiverr, 2026-b).
- **Fiverr's prices in this plan are not verified.** Its price pages blocked the lookup, so the figures come from search previews of Fiverr's own cost guides. Check them on the day.

### Vetting, in five steps

Both platforms give the same advice: write the brief first, compare several freelancers, and start small (Fiverr, 2026-a; Upwork, 2026-c).

1. Write the brief below before looking at anyone.
2. Shortlist three people with work for consumer apps or education products in their portfolio.
3. Ask each the same question: "What would you not do for this product?" A good answer names something.
4. Pay for the consultation with the best one. Hire for step 3 only if the call taught something.
5. Fixed price, one milestone, a written list of deliverables.

### The brief

```text
Product:       LingoBlack, a free web app for learning vocabulary with mnemonics
               and spaced repetition. In beta, invite-only, two courses.
Audience:      Serious adult language learners, 18 to 35. Secondary:
               developers and employers (education companies first).
What exists:   This plan, the SEO plan, the analytics plan.
What I want:   1. A written critique of this plan: what to cut, what is missing.
               2. A 30 day content calendar for X and LinkedIn that I write
                  and post myself.
What I don't:  Account management, paid ads, follower growth services.
Constraints:   No tracking pixels. No claims the product can't back.
               Anything posted by someone paid says so.
Budget:        Fixed price. One milestone.
Done when:     Both documents are delivered and one round of questions
               is answered.
```

---

## Launch copy

Written for the beta launch on 2026-12-14: an email to the waitlist, a Reddit post and a press release. Reuse them for the next launch (open sign-up, a new language, Show HN), and update the facts first: course and word counts from the catalog, how many words have a mnemonic, what is not built yet, and the offer's dates. They follow the one set of facts in [aeo.md](./aeo.md#one-set-of-facts).

**The Founding Member offer.** Everyone who makes an account from 2026-12-14 through 2027-01-12 gets every Premium feature free for life, if LingoBlack ever adds an optional paid plan. It is a promise to real people: [maintenance-plan.md](./maintenance-plan.md#fixed-dates) says how they are counted. Don't repeat the offer after it ends.

### Email to the waitlist

- **From:** Phil at LingoBlack, `phil@lingoblack.com` (#333), the name and address the welcome email uses (#364)
- **Subject:** You're in. The LingoBlack beta is open.
- **Preview:** Join by January 12 and keep Premium free for life.

> **The forge is open. Come on in.**
>
> Hi {first name}! You asked to hear the moment LingoBlack was ready. Today's the day: the beta is open, and your spot is waiting.
>
> LingoBlack is a vocabulary trainer for people who are serious about a new language. It pairs spaced repetition with short memory stories, so a new word sticks the first time you meet it. Here's what you get today:
>
> - Spanish and French starter courses, 258 words between them
> - Five new words at a time, with audio and a memory story
> - Smart reviews: FSRS brings each word back just in time
> - Four ways to test a word: type it, define it, hear it or see it
>
> **Founding Member offer.** LingoBlack is free. Join by January 12, 2027 and you're a Founding Member: if we ever add an optional paid plan, you get every Premium feature free, for life.
>
> **[Claim my spot]({invite link})** Your invite code is in the link. It's yours and works once.
>
> It's a beta, so some things will break. There's a Send feedback button on every page, and I read every message.
>
> See you at the forge,
> Phil
>
> You're getting this because you joined the beta waitlist at lingoblack.com. Unsubscribe · LingoBlack · {postal address}

The postal address and the unsubscribe link are required by CAN-SPAM before anything is sent.

### Reddit post

For r/languagelearning, from the owner's own account, after checking the community's self-promotion rules. Flair: Resources.

> **I missed old Memrise's "mems," so I built a free spaced repetition app around memory stories. It's in beta, and I'd love honest feedback.**
>
> Hi everyone. I'm Phil, and full disclosure up front: I made the thing I'm about to talk about. It's the app I actually study with.
>
> What made vocab stick for me was old Memrise, where people shared goofy little stories for each word. When those went away I bounced between Anki (powerful, but I spent more time tweaking settings than studying) and Duolingo (fun, but too slow for what I wanted). So I built the middle ground I was looking for.
>
> **What it does today:** Spanish and French starter courses, 258 words in total. Learn 5 words at a time with audio, an example and a memory story, then practice them. Reviews scheduled with FSRS, the same open-source scheduler Anki offers. Type the word, type the meaning, listening and picture cards. Runs in any browser, phone included.
>
> **What it doesn't do yet:** two languages, beginner level only. Memory stories cover the first 70 words of each course, and the rest are coming. You can't write and share your own stories yet: that's the next big feature, and honestly the whole point. No native app and no offline mode.
>
> **Why invite codes?** I'm running this on free hosting so it can stay free, which means I have to cap how many people join. If you want in, leave a comment with the language you're learning and I'll DM you a code.
>
> **About money:** there's no subscription and nothing to pay. If I ever add an optional paid tier, everyone who joins by January 12 gets Premium free for life. No card, no trial, no catch.
>
> **What I'd love to hear:** do the memory stories help or make you cringe? Does the review pace feel right? What language should come next? Tell me what's broken. I'm one person and I'd rather hear it from you.
>
> Mods, I think this fits the self-promotion rules, but please pull it if not. Happy to answer anything, including "why not just use Anki?"

### Press release

> **For immediate release.** Media contact: Phillip Cantu, Founder, `press@lingoblack.com`
>
> **LingoBlack Opens Free Beta of a Vocabulary App That Pairs Spaced Repetition With Memory Stories**
>
> *Learners who join by January 12, 2027 become Founding Members, with any future Premium features free for life.*
>
> WINTER PARK, Fla., Dec. 14, 2026: LingoBlack, a web app for adult language learners who want a serious daily habit, today opened its free beta at lingoblack.com. The app pairs FSRS, an open-source spaced repetition scheduler, with short memory stories that tie each new word to something the learner already knows. The beta launches with Spanish and French starter courses.
>
> Many popular language apps now center on streaks and short games, while flashcard tools ask new users to build and tune their own decks. LingoBlack offers a demanding routine with nothing to set up.
>
> "I built LingoBlack for the learner who wants the black diamond run, not the bunny slope," said Phillip Cantu, founder of LingoBlack. "Ten focused minutes a day, a scheduler that knows when you're about to forget, and a story that makes the word stick. That's the whole idea."
>
> **Available at launch:** two starter courses, 258 words (Spanish Starter, 130, and French Starter, 128). Learn sessions of five new words with audio, an example and a memory story; 140 stories are written, and one for every word is the plan. Four review formats: type the word, type its meaning, listen, or name a picture. Any modern browser on phone or desktop, with an accent bar for á, ñ, ç and œ.
>
> **About LingoBlack.** LingoBlack is a vocabulary app for adult learners who treat a new language as a daily discipline. It combines FSRS spaced repetition with memory stories, so new words stick with less rote drilling. The name comes from the black diamond, the trail sign for an expert ski run. Phillip Cantu founded LingoBlack in 2026.
>
> \###

---

## Budget

| Stage | Item | Cost (USD) |
| --- | --- | --- |
| Now | X, LinkedIn, Reddit, Discord, DEV, meetups, class packs, SCORE mentoring | 0 |
| Stage 2 (the domain is live) | 100 mnemonic cards, shipped | 21.98 |
| Stage 2 | AlternativeTo listing | 0 |
| Before the public launch, on the owner's approval | Upwork consultation | About 12 to 47 |
| Before the public launch, on the owner's approval | Upwork plan review and content calendar | About 64 to 330 |
| Not planned | One produced asset on Fiverr, such as a short demo video | From about 70 plus fees, not verified |
| Not planned | X Premium | 8 a month |
| Not planned | A social media manager, 5 hours a week | About 280 to 700 a month |
| Not planned | Paid ads | From 5 a day |

Planned total: **0 USD today, and at most about 400 USD** if every optional step is approved. The domain's own cost, 11.17 USD a year, is not counted here.

The other cost is time: about three and a half hours a week, plus one evening and one technical post a month. It is tracked in the weekly log, because a channel that costs four hours for one learner is expensive at any price.

---

## Implementation plan

Four stages. Each waits on the gate named in its heading.

### Stage 0: set up (now, 0 USD)

- **The brand is decided: LingoBlack** (2026-11-28, #215). The trademark search found no exact match, and the handle is `lingoblackapp` on every network, because `LingoBlack` is taken on X ([rebranding/decision.md](./rebranding/decision.md)).
- **Tidy the owner's X and LinkedIn profiles:** one line on what LingoBlack is, and the link. A line to start from is under [A line for the profiles](#a-line-for-the-profiles). It is a suggestion, and the profiles are the owner's to edit.
- **Write a bank of posts:** twelve words of the week, taken from the two courses, and four building-in-public posts, taken from `docs/` and the changelog. All 16 are drafted, and two on the method that this list didn't plan for, so the bank holds 18. See [The post bank](#the-post-bank).
- **Request a SCORE mentor** and send this plan.
- **Start the weekly log** (see Measuring results). It is [marketing-log.md](./marketing-log.md), started 2026-12-24 with an empty first week.
- **Start posting posts that carry no link.** They need no gate.

### Stage 1: measured posts (waits on #211 and #212 Stage 1)

- **Confirm a shared link shows a card.** Paste a LingoBlack link into an X draft and a LinkedIn draft and look at the preview. Done 2026-12-24: see [Link previews](#link-previews-checked-2026-12-24).
- **Add UTM tags to every link,** from the table below. The three links in the post bank are tagged, and [analytics.md](./analytics.md#campaign-links) lists every value.
- **Start the weekly rhythm in full:** X, LinkedIn, and the small dose of Reddit and Discord.
- **Make invite codes in labeled batches** and hand the first batch to the people who have already asked for one. The `--batch` option is built (#213, see Measuring results).
- **Start the mnemonic challenge** on X.

### Stage 2: print and listings (waited on the domain, live since 2026-11-29)

- **Order the first 100 mnemonic cards,** with a static QR code that points at the new domain.
- **Submit LingoBlack to AlternativeTo** as an alternative to Memrise and Anki.
- **Create the LinkedIn Page.**
- **Go to the first meetup with cards.**
- **Send the first three class packs.**
- **Publish the Anki deck** on AnkiWeb, with a link to the course page.
- **Publish the first DEV post,** with its canonical URL set.

### Stage 3: launch (waits on open sign-up, which waits for #193)

- **Book the Upwork consultation and review** before launch day, so the expert's changes land first.
- **Show HN,** then Product Hunt a week or more later, so the two don't blur in the data.
- **Give each learner invites to share,** if sign-up is still limited.
- **Propose a lightning talk** at the next polyglot event with open dates.

---

## Measuring results

### Tools

| Question | Measured by | Where |
| --- | --- | --- |
| Which channel sends visitors? | Visits by `utm_source` and by referrer | PostHog (#211), "LingoBlack marketing" dashboard |
| Do they do anything? | The funnel from landing page to `signup_completed` and `session_completed`, per channel | PostHog. Same-day steps only, a limit of cookieless mode ([analytics.md](./analytics.md)) |
| Which channel's sign-ups stay? | Sign-ups, and day 7 retention, per invite batch | LingoBlack's own database |
| Is anyone talking about LingoBlack? | Searches for the brand name | Google Search Console and Bing Webmaster Tools (#212) |
| Does a post land? | Impressions, replies and link clicks per post | Each platform's own post statistics |
| Does print work? | Scans, counted as visits from `utm_medium=print` | PostHog |
| What did it cost? | Dollars and hours per learner who finishes a session | The weekly log |

### UTM tags

This extends the table in [analytics.md](./analytics.md).

| Tag | Values |
| --- | --- |
| `utm_source` | `x`, `linkedin`, `reddit`, `discord`, `dev`, `ankiweb`, `alternativeto`, `hackernews`, `producthunt`, `card`, `flyer`, `talk`, `classpack` |
| `utm_medium` | `social`, `community`, `listing`, `email`, `print`, `event` |
| `utm_campaign` | `word-of-the-week`, `build-in-public`, `mnemonic-challenge`, `beta-launch`, `profile`, or the event's name and month |

Which medium goes with which source: `social` for `x` and `linkedin`. `community` for `reddit`, `discord` and `dev`. `listing` for `ankiweb`, `alternativeto`, `hackernews` and `producthunt`. `print` for `card` and `flyer`. `event` for `talk`. `email` for `classpack`. `profile` is the link in the owner's X and LinkedIn profiles, and is a suggestion (see [A line for the profiles](#a-line-for-the-profiles)).

A card's QR code holds a full tagged address, for example `https://{host}/courses?utm_source=card&utm_medium=print&utm_campaign=meetup-2027-02`. Each print run gets its own campaign value.

### Link previews, checked 2026-12-24

Each link was typed into the compose box on X (the `lingoblackapp` account) and on LinkedIn (the owner's profile), then the box was cleared and closed. Nothing was posted and no draft was saved.

| Link | X | LinkedIn |
| --- | --- | --- |
| `https://lingoblack.com/` | A large card. Image: the default one, the mark with "LingoBlack" and "Stop Brute-Forcing Your Vocabulary." Title over the image: "Learn Vocab with Mnemonics & Spaced Repetition · LingoBlack". Under it: "From lingoblack.com". No description | A small card. Image: the same one, as a thumbnail on the left. Title: the same. Under it: "lingoblack.com". No description |
| `https://lingoblack.com/courses/spanish-starter` | **No card.** The link stayed plain text in three tries, one of them with `/courses/french-starter` | A small card. Image: the default one, not one for the course. Title: "Spanish Starter: Spanish Vocab with Mnemonics · LingoBlack". Under it: "lingoblack.com". No description |

- **Both networks read the tags.** The titles are the ones in each page's first response, so the gate's tags work (#212).
- **Discord, Slack and iMessage were checked on 2026-12-31,** with a course link. All three show a card, and Discord and Slack show the description too ([seo.md](./seo.md#link-previews-2026-12-31)).
- **Neither card shows the description.** The pages do send one, in `og:description`. Don't count on it being read.
- **Why X showed no card for a course page is not known.** The page answers X's crawler with the same kind of tags as the home page: a title, a description, `og:image` and `twitter:card`, checked with `curl` as `Twitterbot` the same day. It may be that X had not fetched the page yet. So look at the card in the compose box before any post with a course link, and try again another day before changing code.
- **The course page's description said "130 words, each with a mnemonic"** when this was checked, though 140 of the 258 words have a story ([aeo.md](./aeo.md#one-set-of-facts)). It isn't shown in either card. Corrected the same day to "with mnemonics".

### Invite batches

PostHog can't say which sign-ups came from which channel across days, and it never sees an invite code, on purpose. The database can. Since #213 (built 2026-12-23) the `invites` table records a `batch` label beside a code's hash and who claimed it.

- **Make a batch** with `--batch`, one label per channel, for example `meetup-2027-02` or `spanish-101-class`. A label is 1 to 40 lowercase letters, digits and dashes:

  ```bash
  bun run --cwd apps/api db:create-invites --count 10 --batch meetup-2027-02 --target production --yes
  ```

- **Count each batch** with `db:invite-batches`. It prints the codes, sign-ups, first sessions and day 7 retention of every batch, and changes nothing:

  ```bash
  bun run --cwd apps/api db:invite-batches --target production
  ```

- **What the numbers mean.** A sign-up is a code that made an account. A first session is an account with at least one review. Day 7 retention is the accounts that studied 7 or more days after signing up, out of the sign-ups from 7 or more days ago. The details are in [`apps/api/README.md`](../apps/api/README.md#invite-codes-191), "Invite codes".
- **The Privacy Policy says so.** A batch label on a claimed code says where an account came from, so `/privacy` lists it with what LingoBlack stores.

Codes made before #213 have no batch, and are counted together as "(no batch)". A code's batch is set when it is made and can't be added later with a script, so make a new batch for each channel.

This is the only code change the marketing plan asks for.

### The weekly log

One row a week, kept in [marketing-log.md](./marketing-log.md). It was started on 2026-12-24, in Stage 0, so the hours spent before any post are counted too.

| Week | Hours | Dollars | Posts (X / LinkedIn / other) | Visits with a known source | Sign-ups | Finished a session | Best post, and why |
| --- | --- | --- | --- | --- | --- | --- | --- |

### Does the short format work?

**Not started.** Nothing has been posted in [the short format](#the-short-format-for-x) yet, so there is no result. After four weeks of posting on X, compare those posts with the owner's other posts from the same weeks, then keep or drop the format (#377).

One row per post:

| Date | Post | Pillar | Short format? | Impressions | Profile visits | Tagged visits, if it had a link |
| --- | --- | --- | --- | --- | --- | --- |

- **Profile visits** come from X's own post statistics. Whether the owner's account shows them for each post was not checked.
- **Tagged visits** come from PostHog. Most posts carry no link, so most rows leave this blank. Visits from the link in the profile can't be tied to one post.
- **Keep a few Word of the week posts out of the format,** with only the word and its story. Otherwise the comparison is between subjects, not formats.
- **Four weeks is about 12 posts.** That is enough to choose what to try next, not to prove anything. Compare the middle post of each group, so one lucky post doesn't decide it.

| Four weeks ending | Short format: posts, middle profile visits, tagged visits | Other posts: the same | Keep or drop, and why |
| --- | --- | --- | --- |

### Targets

Small on purpose. LingoBlack is invite-only, and the first goal is to learn which channel works.

| When | Target |
| --- | --- |
| End of Stage 0 | `lingoblackapp` is claimed on X and LinkedIn, 16 posts are written, and a mentor has read this plan |
| 30 days into Stage 1 | 12 posts on X and 4 on LinkedIn. Every link tagged. 25 invite codes handed out in labeled batches |
| 90 days into Stage 1 | 100 visits with a known source. 25 sign-ups. 10 learners who finished a session. One channel named as the best by learners per hour |
| 30 days into Stage 2 | 100 cards given out and at least 10 scans. One class pack accepted. The AlternativeTo listing submitted |

Followers are not a target. A follower who never opens LingoBlack is a vanity number, the same kind [R8](https://github.com/hereisphil/lingoblack/blob/capstone-final/docs/capstone/research/R8-Notes.md) set aside.

### Review

Monthly, with the analytics and SEO reviews.

- **Double down** on the channel with the most learners who finished a session per hour spent.
- **Change or drop** a channel with no finished session after 60 days.
- **Reddit gets the same test** as everything else. If its small dose out-performs X, the data wins over the owner's preference.

---

## Limits and dependencies

- **Analytics (#211) comes first.** Without it, nothing here can be judged.
- **Link previews (#212).** Until Stage 1 of the SEO plan ships, a shared link is a blank card. Whether X and LinkedIn read tags set by JavaScript was not confirmed, so the test is to paste a link and look. Pasted on 2026-12-24: both show a card for the home page, and X showed none for a course page ([Link previews](#link-previews-checked-2026-12-24)).
- **The domain and the brand.** Printed cards, the AlternativeTo listing and the LinkedIn Page are all hard to rename, so they waited for both. Both are settled: `lingoblack.com` was bought on 2026-11-28 and live on 2026-11-29 (#215).
- **Invite-only sign-up (#191).** Marketing can bring a visitor to a course page and no further without a code. Until that changes, the goal is learning which channels work, and a small group of real learners.
- **One person.** The rhythm assumes three and a half hours a week. If that slips, the order to cut is Reddit, then DEV, then LinkedIn's Page. X and the weekly LinkedIn post stay.
- **Unverified numbers.** Fiverr's prices came from search previews. The Facebook and Instagram reach figures come from one vendor's study that disagrees with itself. The Dropbox figure is the founder's own. Each is marked where it is used.
- **US data.** Pew's numbers are for US adults. Learners elsewhere may sit on different platforms, which matters for the Latin American Spanish plan in [i18n.md](./i18n.md).
- **Not legal advice.** The FTC points are this plan's reading of the FTC's own pages.

---

## Open questions

| Question | How it gets answered |
| --- | --- |
| Memli or FluentVine? | Answered 2026-11-28: neither. The product becomes LingoBlack (#215, [rebranding/decision.md](./rebranding/decision.md)) |
| Are language learners on X responsive to mnemonic posts? | Stage 0 and Stage 1 posts, judged in the weekly log |
| Do X and LinkedIn previews read LingoBlack's tags? | Answered 2026-12-24: yes for the home page on both, and for a course page on LinkedIn. X showed no card for a course page, and why is not known. See [Link previews](#link-previews-checked-2026-12-24) |
| Is CC BY 4.0 content compatible with AnkiWeb's shared deck license? | AnkiWeb's default license is personal use, and authors may grant more rights but not add restrictions. Read the terms in full, and ask on the Anki forum, before publishing |
| What is the owner's preferred employer type? | Answered 2026-12-23: education companies, meaning language learning and edtech. See Audience B |
| Is X Premium worth 8 USD a month? | Revisit after 90 days of Stage 1, with the log |
| What does AlternativeTo's paid fast track cost? | Still open. Read again on 2026-12-24: the terms and the FAQ both say it is a one-time fee and that the price is shown at checkout, and neither gives the amount (AlternativeTo, 2026, n.d.). Read it at checkout, and buy nothing without the owner's approval |
| When and where are the 2027 polyglot events? | Check the Polyglot Gathering and Polyglot Conference sites in early 2027 |

---

## References

Read on 2026-11-27, except the four memory studies (Atkinson and Raugh, Cepeda et al., Dunlosky et al., Karpicke and Roediger), read on 2026-12-23. Where a page showed no date, the reference says "n.d." A few help-center titles are taken from the page's address and should be checked against the page before this plan is exported.

AlternativeTo. (2026, October 7). *Terms of service*. <https://alternativeto.net/terms/>

AlternativeTo. (n.d.). *Frequently asked questions*. Read on 2026-12-24. <https://alternativeto.net/faq/>

American Library Association. (2025, May 29). *User-initiated exhibits, displays, and bulletin boards: An interpretation of the Library Bill of Rights*. <https://www.ala.org/advocacy/intfreedom/librarybill/interpretations/exhibitsdisplaysbulletinboards>

America's SBDC. (n.d.). *About us*. <https://americassbdc.org/about-us/>

AnkiWeb. (2018, October 17). *Terms and conditions*. <https://ankiweb.net/account/terms>

Atkinson, R. C., & Raugh, M. R. (1975). An application of the mnemonic keyword method to the acquisition of a Russian vocabulary. *Journal of Experimental Psychology: Human Learning and Memory, 104*(2), 126-133. <https://escholarship.org/uc/item/5gb7g0zc>

BetaList. (n.d.). *Frequently asked questions*. <https://betalist.com/faq>

Bier, N. [@nikitabier]. (2025, October 19). *Links are not deboosted. They have lower engagement and we are trying to fix that* [Post]. X. <https://x.com/nikitabier/status/1980042761819828393>

Cepeda, N. J., Pashler, H., Vul, E., Wixted, J. T., & Rohrer, D. (2006). Distributed practice in verbal recall tasks: A review and quantitative synthesis. *Psychological Bulletin, 132*(3), 354-380. <https://doi.org/10.1037/0033-2909.132.3.354>

Cozma, I. (2026, October 9). *Influencer marketing benchmark report*. inBeat Agency. <https://inbeat.agency/blog/influencer-marketing-benchmark-report>

Cucu, E. (2026, September 3). *Social media reach*. Socialinsider. <https://www.socialinsider.io/blog/social-media-reach/>

dae. (2020, June 13). *Shared decks now have a support link* [Forum post]. Anki Forums. <https://forums.ankiweb.net/t/shared-decks-now-have-a-support-link/85>

DEV Community. (n.d.). *Editor guide*. <https://dev.to/p/editor_guide>

Discord. (n.d.). *Enabling Server Discovery*. <https://support.discord.com/hc/en-us/articles/360030843331-Enabling-Server-Discovery>

Dixon, V. (2026, September 3). *Building in public: Pros and cons*. Mercury. <https://mercury.com/blog/building-in-public-pros-cons>

Dunlosky, J., Rawson, K. A., Marsh, E. J., Nathan, M. J., & Willingham, D. T. (2013). Improving students' learning with effective learning techniques: Promising directions from cognitive and educational psychology. *Psychological Science in the Public Interest, 14*(1), 4-58. Abstract read at <https://scholars.duke.edu/publication/954654>

Federal Trade Commission. (n.d.). *FTC's Endorsement Guides: What people are asking*. <https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking>

Federal Trade Commission. (2019, November). *Disclosures 101 for social media influencers*. <https://www.ftc.gov/business-guidance/resources/disclosures-101-social-media-influencers>

Federal Trade Commission. (2024, August 22). *Trade regulation rule on the use of consumer reviews and testimonials* (16 CFR Part 465). Federal Register. <https://www.govinfo.gov/content/pkg/FR-2024-08-22/html/2024-18519.htm>

FedEx Office. (n.d.). *Flyers*. <https://www.office.fedex.com/default/flyers.html>

Fiverr. (2026-a, September 9). *How Fiverr works for clients*. Fiverr Help Center. <https://help.fiverr.com/hc/en-us/articles/360010558038-How-Fiverr-works-for-clients>

Fiverr. (2026-b, June 28). *How to become a Fiverr Pro freelancer*. Fiverr Help Center. <https://help.fiverr.com/hc/en-us/articles/29453001296913-How-to-become-a-Fiverr-Pro-freelancer>

Fiverr. (2026-c, July 28). *Our Community Standards*. Fiverr Help Center. <https://help.fiverr.com/hc/en-us/articles/32242973123985-Our-Community-Standards>

Fiverr. (2026-d, August 6). *Paying for orders, extras, or custom offers*. Fiverr Help Center. <https://help.fiverr.com/hc/en-us/articles/360050216133-Paying-for-orders-extras-or-custom-offers>

Houston, D. (2010). *Dropbox: Startup lessons learned* [Slides]. SlideShare. <https://www.slideshare.net/slideshow/dropbox-startup-lessons-learned-3836587/3836587>

Hsu, C. (2019, March 21). *Is it legal to post flyers?* FindLaw. <https://www.findlaw.com/?p=45567>

Karpicke, J. D., & Roediger, H. L., III. (2008). The critical importance of retrieval for learning. *Science, 319*(5865), 966-968. <https://doi.org/10.1126/science.1152408>

Levinson, J. C. (1984). *Guerrilla marketing: Secrets for making big profits from your small business*. Houghton Mifflin.

Liedtke, M. (2024, March 31). *20 years ago, people thought Google's Gmail launch was an April Fools' Day joke*. PBS NewsHour. <https://www.pbs.org/newshour/nation/20-years-ago-people-thought-googles-gmail-launch-was-an-april-fools-day-joke>

LinkedIn. (n.d.-a). *Create a LinkedIn Page*. LinkedIn Help. <https://www.linkedin.com/help/linkedin/answer/a543852>

LinkedIn. (n.d.-b). *LinkedIn Pages best practices*. <https://business.linkedin.com/marketing-solutions/linkedin-pages/best-practices>

LinkedIn. (n.d.-c). *Maximize your budget*. <https://business.linkedin.com/advertise/ads/best-practices/maximize-your-budget>

LinkedIn. (n.d.-d). *Professional community policies*. <https://www.linkedin.com/legal/professional-community-policies>

Meetup. (n.d.-a). *Can I organize a Meetup group for free?* Meetup Help Center. <https://help.meetup.com/hc/en-us/articles/40507261509645-Can-I-organize-a-Meetup-group-for-free>

Meetup. (n.d.-b). *Language and culture groups in the United States*. <https://www.meetup.com/topics/language/us/>

Meetup. (n.d.-c). *Language exchange groups*. <https://www.meetup.com/topics/language-exchange/>

Meetup. (n.d.-d). *Organizer subscription pricing*. Meetup Help Center. <https://help.meetup.com/hc/en-us/articles/28677808413197>

Mundo Lingo. (n.d.). *Cities*. <https://mundolingo.org/cities>

Nielsen. (2021, November). *Beyond martech: Building trust with consumers and engaging where sentiment is high*. <https://www.nielsen.com/insights/2021/beyond-martech-building-trust-with-consumers-and-engaging-where-sentiment-is-high/>

Pew Research Center. (2026, October 19). *Americans' use of social media in 2026* [Fact sheet]. <https://www.pewresearch.org/internet/fact-sheet/social-media/>

Polyglot Gathering. (2026). *Polyglot Gathering 2026*. <https://www.polyglotgathering.com/2026/en/>

Pozin, I. (2012, April 11). *10 proven ways to market your website*. Forbes. <https://www.forbes.com/sites/ilyapozin/2012/04/11/10-proven-ways-to-market-your-website/>

Product Hunt. (n.d.-a). *How Product Hunt works*. Product Hunt Help Center. <https://help.producthunt.com/en/articles/17734306-1-how-product-hunt-works>

Product Hunt. (n.d.-b). *How to promote your launch and what to avoid*. Product Hunt Help Center. <https://help.producthunt.com/en/articles/17734384-5-how-to-promote-your-launch-and-what-to-avoid>

QR Code Generator. (2026). *What happens to my QR codes after the trial ends?* <https://support.qr-code-generator.com/hc/en-us/articles/7665046137613>

QRCode Monkey. (n.d.). *Frequently asked questions*. <https://www.qrcode-monkey.com/>

Reddit. (n.d.). *Get started with Reddit Ads*. Reddit Ads Help. <https://business.reddithelp.com/s/article/get-started>

Reddit. (2026-a). *Disrupting communities*. Reddit Help. <https://support.reddithelp.com/hc/en-us/articles/360043066412-Disrupting-Communities>

Reddit. (2026-b). *Reddiquette*. Reddit Help. <https://support.reddithelp.com/hc/en-us/articles/205926439-Reddiquette>

Reddit. (2026-c). *Spam*. Reddit Help. <https://support.reddithelp.com/hc/en-us/articles/360043504051-Spam>

Rijo, L. (2026, July 30). *X drops year-old link penalty, Musk tells Zuckerberg on platform*. PPC Land. <https://ppc.land/x-drops-year-old-link-penalty-musk-tells-zuckerberg-on-platform/>

SCORE. (n.d.). *SCORE FAQs: Business mentoring, resources and support*. <https://www.score.org/score-faqs-business-mentoring-resources-support/>

Singh, P. (2026, January 13). *15 proven website promotion ideas to boost traffic in 2026*. Bluehost. <https://www.bluehost.com/blog/website-promotion/>

StickerApp. (n.d.). *Custom stickers*. <https://stickerapp.com/custom-stickers>

University of Michigan Language Resource Center. (n.d.). *Vocabulary tools*. <https://prod.lsa.umich.edu/lrc/language-learning/vocabulary-tools.html>

Upwork. (n.d.-a). *Marketing strategist hourly rates*. <https://www.upwork.com/hire/marketing-strategists/cost/>

Upwork. (n.d.-b). *Social media manager hourly rates*. <https://www.upwork.com/hire/social-media-managers/cost/>

Upwork. (n.d.-c). *What is the Contract Initiation Fee on Upwork?* Upwork Help. <https://support.upwork.com/hc/en-us/articles/26106318334611-What-is-the-Contract-Initiation-Fee-on-Upwork>

Upwork. (2026-a, May 13). *How payments for milestones and fixed-price contracts work*. Upwork Help. <https://support.upwork.com/hc/en-us/articles/211063718-How-payments-for-milestones-and-fixed-price-contracts-work>

Upwork. (2026-b, August 14). *How to purchase and manage a consultation on Upwork*. Upwork Help. <https://support.upwork.com/hc/en-us/articles/4411762251411-How-to-purchase-and-manage-a-consultation-on-Upwork>

Upwork. (2026-c, October 26). *Tips for interviewing freelancers and scoping your project*. Upwork Help. <https://support.upwork.com/hc/en-us/articles/360048876254-Tips-for-interviewing-freelancers-and-scoping-your-project>

Upwork. (2026-d, August 19). *Understand freelancer talent badges*. Upwork Help. <https://support.upwork.com/hc/en-us/articles/211063568-Understand-freelancer-talent-badges>

Upwork. (2026-e, November 20). *What is the Client Marketplace Fee?* Upwork Help. <https://support.upwork.com/hc/en-us/articles/4660220468499-What-is-the-Client-Marketplace-Fee>

Upwork. (2026-f, April 1). *What kind of jobs aren't allowed on Upwork?* Upwork Help. <https://support.upwork.com/hc/en-us/articles/1500007578942-What-kind-of-jobs-aren-t-allowed-on-Upwork>

Vistaprint. (n.d.). *Standard business cards*. <https://www.vistaprint.com/business-cards/standard>

X Corp. (n.d.-a). *About X Premium*. X Help Center. <https://help.x.com/en/using-x/x-premium>

X Corp. (n.d.-b). *Ads pricing*. X Help Center. <https://help.x.com/en/business-and-advertising/ads-pricing>

X Corp. (2025, April). *Authenticity*. X Help Center. <https://help.x.com/en/rules-and-policies/authenticity>

Y Combinator. (n.d.). *Show HN guidelines*. Hacker News. <https://news.ycombinator.com/showhn.html>
