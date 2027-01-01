// What the scheduled job is allowed to add from. Nothing personal belongs in here.
// Each list is rows of: id or address, name, tags, one line on why it's worth it.
const rows = t => t.trim().split('\n').map(l => l.split('|').map(x => x.trim()));

// Apple podcast id | show | tags | why
export const SHOWS = rows(`
1484511465|Cautionary Tales|story,history|A true disaster, told as a story, with a lesson you can retell.
788236947|Song Exploder|music,creative|A musician takes one song apart and shows how it was made.
1143845868|Dissect|hiphop,music|One record, studied line by line.
1494989268|Think Fast Talk Smart|comm,business|Short, practical help with speaking well.
1171270672|Twenty Thousand Hertz|music,science|The story behind a sound you thought you knew.
1119389968|Revisionist History|history,culture|Something everyone agrees on, looked at again.
290783428|Planet Money|money,business|Economics, told through one odd story.
1028908750|Hidden Brain|psych|Why people do what they do, explained with real research.
152249110|Radiolab|science,story|A strange question, followed until it gets stranger.
1614253637|Search Engine|culture,tech|One question you were too shy to ask, properly answered.
1150510297|How I Built This|business,story|A founder explains what nearly went wrong.
1376577202|Decoder Ring|culture,history|A cultural mystery, solved.
1150800298|Heavyweight|story,psych|Someone goes back to a moment they never got over.
934552872|Switched on Pop|music,culture|Why a song works, in plain words.
1658118308|Daybreak|business,india|Indian business, one story at a time.
73330895|In Our Time|history,science|Three experts explain one big idea from scratch.
1545953110|Huberman Lab|fitness,science|The science of sleep, training and focus, in detail.
394775318|99% Invisible|design,culture|The thinking inside things you walk past every day.
354668519|Freakonomics Radio|money,psych|The hidden side of an everyday question.
`);

// YouTube channel id | channel | tags | fewest views in thousands | why
export const CHANNELS = rows(`
UCsXVk37bltHxD1rDPwtNM8Q|Kurzgesagt|science,space|500|A huge idea made clear, with lovely animation.
UCHnyfMqiRRG1u-2MsSQLbXA|Veritasium|science|500|A surprising idea from science, tested properly.
UCJkMlOu7faDgqh4PfzbpLdg|Nerdwriter1|film,culture|100|A close look at how a piece of art gets its effect.
UCYO_jab_esuFRV4b17AJtAw|3Blue1Brown|maths,science|200|Maths you can see, even if you never liked maths.
UC2C_jShtL725hvbm1arSV9w|CGP Grey|history,culture|500|A dry, quick explanation of something oddly complicated.
UCU_W0oE_ock8bWKjALiGs8Q|Charisma on Command|comm,psych|100|What a good talker is doing, and how to borrow it.
UCeTfBygNb1TahcNpZyELO8g|Jacob Geller|games,culture|200|A thoughtful essay that starts in games and ends somewhere else.
UCmGSJVG3mCRXVOP4yZrU1Dw|Johnny Harris|history,politics|500|The story behind a border, a rule or a headline.
UCE4Gn00XZbpWvGUfIslT-tA|MagnatesMedia|business,story|200|A company's rise or fall, told like a film.
UCjFqcJQXGZ6T6sxyFB-5i6A|Every Frame a Painting|film|20|How films say things without words.
UCgNg3vwj3xt7QOrcIDaHdFg|PolyMatter|business,politics|100|How a country or company really works.
UCP5tjEmvPItGyLhmjdwP7Ww|RealLifeLore|history,politics|500|Geography that explains the news.
UC6107grRI4m0o2-emgoDnAA|SmarterEveryDay|science|500|An engineer's honest curiosity, followed all the way.
UCAuUUnT6oDeKwE6v1NGQxug|TED|comm,psych|60|One idea, and a lesson in how to present it.
UCsooa4yRKGN_zEE8iknghZA|TED-Ed|history,science|200|A short, beautifully drawn lesson.
UCBa659QWEk1AI4Tg--mrJ2A|Tom Scott|culture,tech|500|Something real and odd, explained on the spot.
UCxt2r57cLastdmrReiQJkEg|Tom Nicholas|culture,politics|150|A careful essay on culture and who it serves.
UCLXo7UDZvByw2ixzpQCufnA|Vox|culture,history|300|A good question, answered with great visuals.
UC6nSFpj9HTCZ5t-N3Rm3-HA|Vsauce|science,psych|500|A simple question that turns into ten others.
UC9RM-iSvTu1uPJb8X5yp3EQ|Wendover Productions|business,tech|400|The hidden system behind something you use.
UCuCkxoKLYO_EQ2GeFtbM_bw|Half as Interesting|culture,comedy|400|A small, silly fact, taken very seriously.
UCoxcjq-8xIDTYp3uz647V5A|Numberphile|maths|150|A number with a story.
UCnkp4xDOwqqJD7sSM3xdUiQ|Adam Neely|music|100|Music theory for people who just like music.
UCvQECJukTDE2i6aCoMnS-Vg|Big Think|psych,science|200|An expert explains one idea from their life's work.
UC4eYXhJI4-7wSWc8UNRwD4A|NPR Music|music|300|A live set, close up and without tricks.
`);

// feed | site | writer | tags | why
export const SITES = rows(`
https://www.experimental-history.com/feed|Experimental History|Adam Mastroianni|psych,comm|Psychology with jokes, from a writer who tests his own ideas.
https://www.honest-broker.com/feed|The Honest Broker|Ted Gioia|music,culture|A music historian on where culture is heading.
https://www.oneusefulthing.org/feed|One Useful Thing|Ethan Mollick|tech,business|Clear, hands-on thinking about AI.
https://www.derekthompson.org/feed|Derek Thompson|Derek Thompson|culture,science|A big question about modern life, argued with evidence.
https://waitbutwhy.com/feed|Wait But Why|Tim Urban|psych,science|A giant topic made friendly with stick figures.
https://calnewport.com/feed/|CalNewport.com|Cal Newport|tech,psych|Short notes on attention and doing good work.
https://dynomight.net/feed.xml|Dynomight|dynomight|science,culture|A curious mind checks something you assumed was settled.
https://moretothat.com/feed/|More To That|Lawrence Yeo|psych,money|An illustrated essay on living well.
https://www.henrikkarlsson.xyz/feed|Escaping Flatland|Henrik Karlsson|creative,psych|A quiet essay on thinking, work and people.
https://www.programmablemutter.com/feed|Programmable Mutter|Henry Farrell|tech,politics|Technology and power, explained by a political scientist.
https://www.themarginalian.org/feed/|The Marginalian|Maria Popova|creative,culture|Old books and letters, and what they still have to say.
https://www.noahpinion.blog/feed|Noahpinion|Noah Smith|money,politics|Economics, argued plainly.
https://www.astralcodexten.com/feed|Astral Codex Ten|Scott Alexander|psych,science|A long, funny, careful argument.
https://www.worksinprogress.news/feed|Works in Progress|Works in Progress|history,science|How something useful got invented, and what came next.
https://www.construction-physics.com/feed|Construction Physics|Brian Potter|tech,history|How big things get built, and why it costs so much.
https://animationobsessive.substack.com/feed|Animation Obsessive|Animation Obsessive|anim,film|The story behind a piece of animation.
https://www.strangeloopcanon.com/feed|Strange Loop Canon|Rohit Krishnan|tech,business|An essay on technology and how organisations think.
`);

// Wikidata id | service | tags | strong content | why. Chosen and described by hand. The job confirms year, length and director.
export const FILMS = rows(`
Q66316924|Apple TV|crime,history|Violence, racism|A marriage and a crime, told from inside the guilty house. Long, and it earns it.
Q104686893|Apple TV|drama,music|Some sexual jokes|The only hearing person in her family wants to sing. Warm without being soft.
Q48818107|Netflix|drama,politics|Mass shooting, distressing|An attack, then the harder part: how a country answers it.
Q58894738|Netflix|drama,history|Mentions of abuse|Two old men who disagree about everything, learning to listen.
Q37342034|Netflix|comedy,story|Bloody violence|Six short westerns, each with its own trick.
Q17508302|Netflix|drama,world|War violence, child soldiers|A boy pulled into a war. Hard to watch and harder to forget.
Q104044312|Apple TV|history,tech|Strong language|A puzzle game turns into a Cold War thriller.
Q111433290|Netflix|anim,action||Monster hunters find out who wrote the history books.
Q110795287|Netflix|doc,crime|Emotional abuse|A dating app, a private jet, and a bill nobody expected.
Q73093591|Netflix|drama,film|Heavy drinking|How one writer's grudge became a famous script. Black and white, and quick.
Q27958185|Netflix|drama,romance|Strong language|Two people, one afternoon, and the life they didn't have.
Q114246242|Apple TV|action,sport|Crashes, strong language|Racing you feel in your stomach. Turn it up.
Q22908422|Netflix|history,world|War, death of family|A revolution seen from a child's height.
Q124439306|Prime Video|comedy,crime|Violence, drug use|Improv actors go undercover. Saying "yes, and" gets dangerous.
Q60903913|Netflix|doc|Terminal illness, death|Forty minutes with people deciding how to say goodbye.
Q64787973|Apple TV|comedy,drama||A daughter, her charming father, and a suspicion that needs cocktails.
Q55603751|Netflix|comedy,romance|Some sexual jokes|Childhood friends, one awkward gap, and a very funny dinner.
Q20966464|Netflix|doc,politics|Real violence and death|A protest becomes an uprising, filmed from inside the crowd.
Q116026420|Apple TV|music,comedy|Strong language|A mother, a son and a guitar from a skip.
Q113258929|Netflix|comedy,crime|Drug use, bullying|Two students swap revenges. Sharper than it looks.
Q99191029|Netflix|doc,tech|Mentions of self-harm|The people who built your feed explain what it wants.
Q115616116|Apple TV|history,drama|War, racism|A boy crosses a bombed city to get home.
Q27959487|Netflix|romance,drama||Two lonely neighbours agree to keep each other company at night.
Q115010349|Prime Video|romance,drama|Sexual scenes|A love story about what strangers think they're owed.
Q100097551|Netflix|doc,crime|Real murder of a family|Told only with messages and footage that already existed.
Q111950437|Netflix|comedy,music|Cruel adults|A clever child, a monstrous headmistress, and songs worth learning.
Q122636873|Prime Video|drama,space||A farm worker's son keeps applying to become an astronaut.
Q83621079|Netflix|drama,world|Violence, child in danger|Three journeys towards one border.
Q124052917|Prime Video|comedy,romance|Strong language|Everyday noise turns into rhythm in his head. Playful and odd.
Q115804021|Prime Video|horror,comedy|Bloody violence|A slasher with a time machine and a sense of humour.
Q110027782|Apple TV|drama,comedy|Strong language|A party host who can lift any room except his own life.
Q130569520|MUBI|crime,drama|Strong language|An art thief with a poor plan, watched very patiently.
Q55648020|JioHotstar|india,romance|Terminal illness|Two young people in Jamshedpur, short of time and not of jokes.
Q137843740|Netflix|world,drama||A long film to give a whole evening to.
`);

// Names looked up once in Apple's India store by tools/artists.mjs; the ids land in job/artists.json
export const ARTISTS = `Kendrick Lamar,J. Cole,Seedhe Maut,KR$NA,DIVINE,Prabh Deep,Hanumankind,Raftaar,Clipse,Little Simz,JID,Freddie Gibbs,Denzel Curry,Vince Staples,Earl Sweatshirt,Nas,Run The Jewels,Danny Brown,A$AP Rocky,billy woods,Dave,Loyle Carner,Noname,Rapsody,MIKE,Lupe Fiasco,Common,Radiohead,Fontaines D.C.,IDLES,Big Thief,Bon Iver,Sufjan Stevens,Beyoncé,SZA,Solange,Frank Ocean,Kali Uchis,ROSALÍA,Bad Bunny,Burna Boy,Tems,Tinariwen,Mdou Moctar,Kamasi Washington,Makaya McCraven,Nala Sinephro,Khruangbin,Floating Points,Four Tet,Jamie xx,Björk,FKA twigs,James Blake,Charli xcx,Billie Eilish,Lana Del Rey,Fiona Apple,Mitski,Anoushka Shankar,Arooj Aftab,Prateek Kuhad,The Local Train,Peter Cat Recording Co.,Ali Sethi,A.R. Rahman,Nick Cave & The Bad Seeds,Tame Impala,Gorillaz,LCD Soundsystem`.split(',');
