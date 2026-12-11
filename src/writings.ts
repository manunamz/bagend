// Bilbo's papers, as they lie on the desk. Everything on these pages is written for this hole:
// his voice, his jokes and his lists are our own, with only the names borrowed from the Shire.

export type Paper = { title: string; html: string };

export const PAPERS: Paper[] = [
  {
    title: 'The title page',
    html: `
<p class="center"><span class="struck">My Diary</span><span class="struck">My Unexpected Journey</span><span class="struck">There and Back Again, and What Happened After</span><span class="struck">A Hobbit's Holiday</span><span class="struck">The Downfall of the Lord of the Rings <small>(too grand; and not mine to tell)</small></span></p>
<h2 class="big">There and Back Again</h2>
<p class="center"><i>a hobbit's tale</i><br>by Bilbo Baggins</p>
<p class="center hand">(with the dates put right by Frodo, who is better at dates)</p>
<p class="date">Bag End, Underhill, Hobbiton · begun S.R. 1342, still not finished</p>
<p>Note to self: the first chapter is still about a hole in the ground. Everyone who has read it says the hole is the best part, which is either a great compliment to the hole or a very poor one to the rest. Leave it. Begin with the hole.</p>
<p>Second note to self: find a better word than <i>comfortable</i>. I have used it eleven times on the first page. On the other hand it is a comfortable hole, and I will not have that said otherwise. <span class="blot"></span></p>`,
  },
  {
    title: 'To whoever is sitting in my chair',
    html: `
<h2>To whoever is sitting in my chair</h2>
<p>Good. I hoped someone would. A chair that nobody sits in goes sad in the joints, and this one has been sat in a great deal, by me, by a wizard who did not fit it, by thirteen dwarves in turn while the fourteenth stood on the table, and by a young cousin with his feet tucked under him, reading things he had not been given leave to read.</p>
<p>So read. These are only papers. Some are bits of the book, some are lists, and some I am not sure what they are. Turn them with the arrows at the sides, or push them along with a finger if you have come without a mouse, which is how I would have done it.</p>
<p>The fire is laid, the kettle has very likely boiled and been forgotten, and the door is not locked. It is never locked. That turned out to matter a good deal more than I expected, one Wednesday in April.</p>
<p>If the clock on the mantel says eleven, pay it no mind. It has said eleven since the morning of my party, and I have come to think it has a point.</p>
<p class="sign">B. Baggins</p>`,
  },
  {
    title: 'Concerning the Party',
    html: `
<h2>Concerning the Party</h2>
<p class="date">the 22nd of September, S.R. 1401</p>
<p>Mine and Frodo's birthday fall on the same day, which saves on cake and doubles the speeches. This year I turn eleventy-one and he comes of age at thirty-three, so between us we make a gross, which is a dreadful word for people and a fine one for guests. There will be exactly a gross of them to dinner. Lobelia will count, so I have counted first.</p>
<h3>To do</h3>
<ul>
<li>Tents in the Party Field: one great one round the Tree, so it stands in the middle like a lamp-post at a dance. Lanterns in every branch.</li>
<li>Kitchens by the roadside. Cooks from every inn within a day's walk. Tell the Green Dragon it is not a competition. (It is.)</li>
<li>Fireworks. G. is bringing them in the cart himself, and has promised something about a dragon, which I have asked him not to make too lifelike. He smiled, which is not a promise.</li>
<li>Presents for everyone, one each, wrapped, with names. Have Frodo write the names; my hand has gone spidery. Do <b>not</b> give the Sackville-Bagginses the spoons. Give them the spoons' box. With a note.</li>
<li>The speech. See the next page, and the page after that, and the one after that.</li>
<li>Pack a bag. Leave it behind the pantry door where nobody looks, because nobody ever looks behind a pantry door, they look in front of it.</li>
<li>Leave the envelope on the mantelpiece. Leave it. <i>Leave it.</i></li>
</ul>
<p class="hand">Seed cakes: four dozen. No, five. The Proudfoots are coming.</p>`,
  },
  {
    title: 'The speech, in drafts',
    html: `
<h2>The speech</h2>
<p class="struck">My dear people. Thank you for coming. Please go home.</p>
<p class="struck">My dear Bagginses and Boffins, Tooks and Brandybucks, Grubbs, Chubbs, Burrowses, Hornblowers, Bolgers, Bracegirdles and Proudfoots</p>
<p class="hand">(Proudfeet. Someone will shout it. Let them.)</p>
<p><b>Draft the third.</b> Say how long I have known them. Say something about halves: that I have not known half of them as long as I'd like, or liked half of them as much as they'd like, or some such. The trick is to make it sound like a compliment for exactly as long as it takes them to work out that it isn't. Then move on before they do.</p>
<p><b>Draft the fourth.</b> Announce Frodo as my heir, which they know. Announce that this is the end, which they do not. Say goodbye. Then do the thing with the envelope and the ring and the dark, and be out of the Field before the first cousin has finished choking on her cake.</p>
<p><b>Draft the fifth.</b> Do not explain the dark. Never explain a trick. Gandalf will have words about this, and he may have them in the study, after.</p>
<p class="hand">Write the halves bit out properly. It has to come out in one breath or it won't land.</p>
<p class="hand">It landed.</p>`,
  },
  {
    title: 'A walking song',
    html: `
<h2>A Walking Song</h2>
<p class="center"><i>to be sung going downhill; uphill one has no breath for it</i></p>
<p class="verse">The kettle sings, the door stands wide,<br>the path runs down the Hill,<br>and I who meant to stay inside<br>find that I never will.<br>For every lane that leaves a gate<br>goes on to join another,<br>and every stranger on the road<br>was once somebody's brother.</p>
<p class="verse">Past Bywater, past Bree I'll go,<br>past where the maps go thin,<br>past hills that only eagles know<br>and doors that let none in;<br>and when the mountains close the way<br>and all the stars are strange,<br>I'll turn my collar up, and say:<br>well, now, that's a change.</p>
<p class="verse">And if I come back round again<br>with mud upon my coat,<br>and sit by my own fire, and then<br>write all of it by rote,<br>you'll know the road was good to me<br>and that I kept my head:<br>for the going is the going's fee,<br>and the coming home is bread.</p>
<p class="hand">Third verse too neat. Keep it. Nobody minds a neat third verse when they are nearly home.</p>`,
  },
  {
    title: 'Of the Thirteen',
    html: `
<h2>Of the Thirteen</h2>
<p>Written down the night after, so that I would never again stand in my own hall unable to tell which was which.</p>
<table>
<tr><th>Name</th><th>Hood</th><th>What I noticed</th></tr>
<tr><td>Dwalin</td><td>dark green</td><td>First through the door. Ate two seed cakes before I had finished saying good evening.</td></tr>
<tr><td>Balin</td><td>scarlet</td><td>White beard, kind eyes, the only one who said thank you. Said it to the cake.</td></tr>
<tr><td>Fili &amp; Kili</td><td>blue</td><td>Young. Wiped their boots on the mat, in a way: by walking on it.</td></tr>
<tr><td>Dori, Nori, Ori</td><td>purple, grey, grey</td><td>Came in a bundle and never quite came apart.</td></tr>
<tr><td>Oin &amp; Gloin</td><td>brown</td><td>Carried the tools. Gloin has a lad at home he spoke of, and I expect we shall hear of him.</td></tr>
<tr><td>Bifur, Bofur, Bombur</td><td>yellow, yellow, pale green</td><td>Fell in a heap on the doormat with a wizard on top, which is the only way I have ever seen a wizard arrive on time.</td></tr>
<tr><td>Thorin</td><td>sky blue, silver tassel</td><td>Last. Did not fall. Looked at the hole as if measuring it for something, and at me as if I had come up short.</td></tr>
</table>
<p>Washing up after: four hours, no breakages, and the plates sang the whole while. I have never got them to do it since. I have tried.</p>
<p class="hand">The contract is in the drawer. The bit about funeral expenses is in very small letters, and I have read it, now, several times.</p>`,
  },
  {
    title: 'Riddles, collected',
    html: `
<h2>Riddles, collected</h2>
<p>Old ones from the Shire, and one or two picked up in the dark that I would rather not say where. <i>Touch the blur to see the answer.</i></p>
<ol>
<li>I have a bed but never sleep, I have a mouth but never eat, and I run and run and stay in place. <span class="answer">A river.</span></li>
<li>Round as a door, green as a hill, brass in the middle and it never stands still, for the whole world comes through it. <span class="answer">A front door, and this one in particular.</span></li>
<li>Thirteen came and left no gift, yet all my pantry they did lift; what fell behind them with a thud? <span class="answer">A wizard.</span></li>
<li>I am light as nothing when I am full, and heavy as a mountain when I am empty. <span class="answer">A pocket, with a certain thing in it.</span></li>
<li>No voice, yet I answer; no legs, yet I run before you all day and lie down with you at dusk. <span class="answer">A shadow.</span></li>
<li>What has a spine but no bones, leaves but no branches, and will keep you up all night without saying a word? <span class="answer">A book. This one, I hope, one day.</span></li>
<li>Eggs. <span class="answer">A hard one to beat.</span></li>
</ol>
<p class="hand">Never again ask "what have I got in my pocket". It is not a riddle. It is a mistake with a question mark on it.</p>`,
  },
  {
    title: 'Seed cake, the Bag End way',
    html: `
<h2>Seed cake</h2>
<p class="center"><i>my mother's, and before her Old Took's cook's, and before that nobody admits</i></p>
<ul>
<li>Butter, half a pound, soft enough to give when asked.</li>
<li>Sugar, the same; the brown kind if the market has been kind.</li>
<li>Three eggs, from hens that have had a good week.</li>
<li>Flour, three quarters of a pound, and a pinch of salt.</li>
<li>Caraway seed, a good spoonful. Two if there will be dwarves.</li>
<li>A splash of milk, and a very small splash of something from the cellar, which is not in my mother's version and is in mine.</li>
</ul>
<p>Beat the butter and sugar till pale. Eggs one by one, scolding each. Fold in the flour and the seed, loosen with the milk, and bake slow in a round tin in a middling oven until a straw comes out clean and the whole hole smells like a Tuesday.</p>
<p>Serves four hobbits, two dwarves, one wizard, or one Bombur.</p>
<p class="hand">Do not slice until cool. I know. I never have either.</p>`,
  },
  {
    title: 'For Frodo',
    html: `
<h2>For Frodo</h2>
<p class="date">left on the desk, the night of the party</p>
<p>My dear boy,</p>
<p>By the time you read this I shall be on the road, and some way along it. Do not come after me; you would catch me, and I should have to be talked out of it, and I have talked myself into it over far too many breakfasts to be talked out now.</p>
<p>The hole is yours. So is everything in it, bar what I have carried off in a bag that is lighter than it ought to be. The Sackville-Bagginses will come round with a measuring tape; be civil, and keep the spoons in sight. Sam's Gaffer knows the garden better than I do, and Sam knows it better than the Gaffer, though neither will say so.</p>
<p>There is one thing I have left you on the mantelpiece, in an envelope, with Gandalf's blessing and against my own inclination. He says it is better with you. He is usually right, and I have never found that cheering. Keep it in your pocket, keep it secret, and do not do what I did, which was to grow fond of it.</p>
<p>I have written you down in the book as the hero of the last part, which is cheating, because the last part has not happened. I have a feeling about it. I have had a feeling about you since you were a boy with jam on both hands and a question about Elves.</p>
<p>Go on your own adventure, when it comes; and when it is over, come home, and sit in the chair, and finish the book.</p>
<p class="sign">Your loving uncle,<br>Bilbo</p>`,
  },
  {
    title: 'A few words of the Elves',
    html: `
<h2>A few words of the Elves</h2>
<p>Learnt in Rivendell, mostly at dinner, mostly wrong. Corrected by Elrond's people with a patience that I found, after a while, slightly pointed.</p>
<table>
<tr><th>They say</th><th>Which is</th><th>My note</th></tr>
<tr><td><i>mellon</i></td><td>friend</td><td>Also opens certain doors, I am told, if you say it to the right one. Try it on the pantry.</td></tr>
<tr><td><i>mae govannen</i></td><td>well met</td><td>What they say when you arrive. Nobody in the Shire says anything when you arrive; they look at your boots.</td></tr>
<tr><td><i>namárië</i></td><td>farewell</td><td>Said as if they will not see you again, every time. They are usually right, with hobbits.</td></tr>
<tr><td><i>hannon le</i></td><td>thank you</td><td>Say it to the cooks. I said it to the cake and have never been allowed to forget it.</td></tr>
<tr><td><i>Elen síla…</i></td><td>(a greeting, under stars)</td><td>I have the rest written down somewhere. It is longer than the walk from here to the gate and twice as pretty.</td></tr>
</table>
<p>Their letters go up and down like the hills do, in curls. I have tried to write my name in them and it comes out looking like a sneeze.</p>
<p class="hand rune">ᛒ ᛁ ᛚ ᛒ ᛟ</p>
<p class="hand">(That is dwarvish, not Elvish. Balin taught me. The dwarves say it is the only sensible way to write and the Elves say nothing at all, in a way that says a great deal.)</p>`,
  },
  {
    title: 'The presents, and their labels',
    html: `
<h2>The presents, and their labels</h2>
<p>A gross of presents is a great many labels, and Frodo's hand gave out at the Bolgers. Here are the ones I did myself, which is to say the unkind ones.</p>
<ul>
<li><b>For Adelard Took, for his very own:</b> an umbrella. He has taken a good many that were not.</li>
<li><b>For Dora Baggins, in memory of a long correspondence:</b> a large waste-paper basket. She has written me more advice than I have had breakfasts, and I have had a great many breakfasts.</li>
<li><b>For Milo Burrows, hoping it will be useful:</b> a gold pen and an ink-bottle. He has never answered a letter in his life.</li>
<li><b>For Angelica's use:</b> a round convex mirror. She is a Baggins, and fond of her face, and I do not blame her, it is a nice face.</li>
<li><b>For Hugo Bracegirdle, from a contributor:</b> an empty bookcase. He borrows books and forgets to return them, and I am returning the favour by not giving him any.</li>
<li><b>For Lobelia Sackville-Baggins, as a present:</b> a case of silver spoons. Not the spoons. A case. She will know which spoons I mean, and that is the present.</li>
</ul>
<p>The rest were mathoms, which is what we call a thing we have no use for and will not throw away. The Shire is full of them. The hole was full of them. It is less full now, and will fill again by spring; mathoms are like that, and so are relations.</p>`,
  },
  {
    title: 'A note from the builders',
    html: `
<h2>A note from the builders</h2>
<p>On the 10th of December, 2001, <i>The Fellowship of the Ring</i> had its first showing, in London, and for a great many people a round green door opened with it. This hole was built twenty-five years on to the day, for the pleasure of going back in.</p>
<p>Nothing here is taken from the films or the books. The rooms, the garden, the furniture and the music are drawn and written from scratch; Bilbo's papers are our own words in his voice, with only the names of the Shire and its people borrowed, in love and in homage. The look leans on the films' Hobbiton: the warm wood and round doors, the low beams, the golden light over the Party Field.</p>
<p>The meadow outside follows an earlier project, Touch Grass, and the idea of a desk you sit at to read follows the memory-den.</p>
<p class="colophon">Built with three.js. Made by manunamz, December 2026. The source is on <a href="https://github.com/manunamz/bag-end" target="_blank" rel="noopener">GitHub</a>. Tolkien's works belong to the Tolkien Estate; the films to New Line Cinema and Warner Bros. This is a fan's tribute, free, and for nothing but the joy of it.</p>`,
  },
];
