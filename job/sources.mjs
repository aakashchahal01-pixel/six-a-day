// What the scheduled job is allowed to add from. Nothing personal belongs in here. The bar is high on purpose: a few sources that are nearly always excellent, and only what many people already thought was worth it.
// Each list is rows of: id or address, name, tags, one line on why it's worth it.
const rows = t => t.trim().split('\n').map(l => l.split('|').map(x => x.trim()));

// Apple podcast id | show | tags | why
export const SHOWS = rows(`
1484511465|Cautionary Tales|story,history|A true disaster, told as a story, with a lesson you can retell.
788236947|Song Exploder|music,creative|A musician takes one song apart and shows how it was made.
1143845868|Dissect|hiphop,music|One record, studied line by line.
1171270672|Twenty Thousand Hertz|music,science|The story behind a sound you thought you knew.
1119389968|Revisionist History|history,culture|Something everyone agrees on, looked at again.
1028908750|Hidden Brain|psych|Why people do what they do, explained with real research.
152249110|Radiolab|science,story|A strange question, followed until it gets stranger.
1614253637|Search Engine|culture,tech|One question you were too shy to ask, properly answered.
1376577202|Decoder Ring|culture,history|A cultural mystery, solved.
1150800298|Heavyweight|story,psych|Someone goes back to a moment they never got over.
934552872|Switched on Pop|music,culture|Why a song works, in plain words.
73330895|In Our Time|history,science|Three experts explain one big idea from scratch.
394775318|99% Invisible|design,culture|The thinking inside things you walk past every day.
`);

// YouTube channel id | channel | tags | fewest views in thousands | why
export const CHANNELS = rows(`
UCsXVk37bltHxD1rDPwtNM8Q|Kurzgesagt|science,space|1500|A huge idea made clear, with lovely animation.
UCHnyfMqiRRG1u-2MsSQLbXA|Veritasium|science|2000|A surprising idea from science, tested properly.
UCJkMlOu7faDgqh4PfzbpLdg|Nerdwriter1|film,culture|200|A close look at how a piece of art gets its effect.
UCYO_jab_esuFRV4b17AJtAw|3Blue1Brown|maths,science|500|Maths you can see, even if you never liked maths.
UC2C_jShtL725hvbm1arSV9w|CGP Grey|history,culture|1000|A dry, quick explanation of something oddly complicated.
UCeTfBygNb1TahcNpZyELO8g|Jacob Geller|games,culture|500|A thoughtful essay that starts in games and ends somewhere else.
UCjFqcJQXGZ6T6sxyFB-5i6A|Every Frame a Painting|film|20|How films say things without words.
UC6107grRI4m0o2-emgoDnAA|SmarterEveryDay|science|1500|An engineer's honest curiosity, followed all the way.
UCAuUUnT6oDeKwE6v1NGQxug|TED|comm,psych|500|One idea, and a lesson in how to present it.
UCBa659QWEk1AI4Tg--mrJ2A|Tom Scott|culture,tech|1000|Something real and odd, explained on the spot.
UCLXo7UDZvByw2ixzpQCufnA|Vox|culture,history|1000|A good question, answered with great visuals.
UC6nSFpj9HTCZ5t-N3Rm3-HA|Vsauce|science,psych|1000|A simple question that turns into ten others.
UCoxcjq-8xIDTYp3uz647V5A|Numberphile|maths|400|A number with a story.
UCnkp4xDOwqqJD7sSM3xdUiQ|Adam Neely|music|300|Music theory for people who just like music.
UC4eYXhJI4-7wSWc8UNRwD4A|NPR Music|music|1000|A live set, close up and without tricks.
`);

// feed | site | writer | tags | why
export const SITES = rows(`
https://www.experimental-history.com/feed|Experimental History|Adam Mastroianni|psych,comm|Psychology with jokes, from a writer who tests his own ideas.
https://waitbutwhy.com/feed|Wait But Why|Tim Urban|psych,science|A giant topic made friendly with stick figures.
https://www.henrikkarlsson.xyz/feed|Escaping Flatland|Henrik Karlsson|creative,psych|A quiet essay on thinking, work and people.
https://www.themarginalian.org/feed/|The Marginalian|Maria Popova|creative,culture|Old books and letters, and what they still have to say.
https://www.astralcodexten.com/feed|Astral Codex Ten|Scott Alexander|psych,science|A long, funny, careful argument.
https://www.worksinprogress.news/feed|Works in Progress|Works in Progress|history,science|How something useful got invented, and what came next.
https://www.construction-physics.com/feed|Construction Physics|Brian Potter|tech,history|How big things get built, and why it costs so much.
https://animationobsessive.substack.com/feed|Animation Obsessive|Animation Obsessive|anim,film|The story behind a piece of animation.
`);

// Wikidata id | service | tags | strong content | why. Chosen and described by hand. The job confirms year, length and director.
export const FILMS = rows(`
Q66316924|Apple TV|crime,history|Violence, racism|A marriage and a crime, told from inside the guilty house. Long, and it earns it.
Q104686893|Apple TV|drama,music|Some sexual jokes|The only hearing person in her family wants to sing. Warm without being soft.
Q48818107|Netflix|drama,politics|Mass shooting, distressing|An attack, then the harder part: how a country answers it.
Q58894738|Netflix|drama,history|Mentions of abuse|Two old men who disagree about everything, learning to listen.
Q37342034|Netflix|comedy,story|Bloody violence|Six short westerns, each with its own trick.
Q17508302|Netflix|drama,world|War violence, child soldiers|A boy pulled into a war. Hard to watch and harder to forget.
Q111433290|Netflix|anim,action||Monster hunters find out who wrote the history books.
Q110795287|Netflix|doc,crime|Emotional abuse|A dating app, a private jet, and a bill nobody expected.
Q73093591|Netflix|drama,film|Heavy drinking|How one writer's grudge became a famous script. Black and white, and quick.
Q27958185|Netflix|drama,romance|Strong language|Two people, one afternoon, and the life they didn't have.
Q114246242|Apple TV|action,sport|Crashes, strong language|Racing you feel in your stomach. Turn it up.
Q22908422|Netflix|history,world|War, death of family|A revolution seen from a child's height.
Q60903913|Netflix|doc|Terminal illness, death|Forty minutes with people deciding how to say goodbye.
Q20966464|Netflix|doc,politics|Real violence and death|A protest becomes an uprising, filmed from inside the crowd.
Q100097551|Netflix|doc,crime|Real murder of a family|Told only with messages and footage that already existed.
Q111950437|Netflix|comedy,music|Cruel adults|A clever child, a monstrous headmistress, and songs worth learning.
Q83621079|Netflix|drama,world|Violence, child in danger|Three journeys towards one border.
Q130569520|MUBI|crime,drama|Strong language|An art thief with a poor plan, watched very patiently.
`);

// Names looked up once in Apple's India store by tools/artists.mjs; the ids land in job/artists.json
export const ARTISTS = `Kendrick Lamar,J. Cole,Seedhe Maut,KR$NA,DIVINE,Prabh Deep,Hanumankind,Raftaar,Clipse,Little Simz,JID,Freddie Gibbs,Denzel Curry,Vince Staples,Earl Sweatshirt,Nas,Run The Jewels,Danny Brown,A$AP Rocky,billy woods,Dave,Loyle Carner,Noname,Rapsody,MIKE,Lupe Fiasco,Common,Radiohead,Fontaines D.C.,IDLES,Big Thief,Bon Iver,Sufjan Stevens,Beyoncé,SZA,Solange,Frank Ocean,Kali Uchis,ROSALÍA,Bad Bunny,Burna Boy,Tems,Tinariwen,Mdou Moctar,Kamasi Washington,Makaya McCraven,Nala Sinephro,Khruangbin,Floating Points,Four Tet,Jamie xx,Björk,FKA twigs,James Blake,Charli xcx,Billie Eilish,Lana Del Rey,Fiona Apple,Mitski,Anoushka Shankar,Arooj Aftab,Prateek Kuhad,The Local Train,Peter Cat Recording Co.,Ali Sethi,A.R. Rahman,Nick Cave & The Bad Seeds,Tame Impala,Gorillaz,LCD Soundsystem`.split(',');
