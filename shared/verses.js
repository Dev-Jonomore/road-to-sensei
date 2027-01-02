// shared/verses.js: old haiku, for whoever meditates with nothing of their own to learn by heart. One line each. To add one, add a line.
//
// The poems are public property, a few hundred years old. The English is ours, so please don't copy a translation from a book.
// by:   who wrote it.
// text: three short lines, at least eight words in all. A full stop or a comma stays on the page when its word is gone.

const haiku = (by, ...lines) => ({ by, text: lines.join("\n") });

export const HAIKU = Object.freeze({
  pond: haiku("Basho", "An old pond.", "A frog jumps in.", "The sound of water."),
  crow: haiku("Basho", "On a bare branch", "a crow has settled down.", "Evening, in autumn."),
  grass: haiku("Basho", "Summer grass.", "It's all that is left", "of what the warriors dreamed."),
  coat: haiku("Basho", "First rain of winter.", "Even the monkey looks", "as if it wants a little coat."),
  kyoto: haiku("Basho", "Here in Kyoto", "I hear a cuckoo,", "and I miss Kyoto."),
  snail: haiku("Issa", "Little snail,", "up Mount Fuji you go.", "No hurry, no hurry."),
  spiders: haiku("Issa", "Spiders in the corner,", "be at ease. I sweep", "only now and then."),
  radish: haiku("Issa", "I asked for the way.", "He pulled out a radish", "and pointed with it."),
  children: haiku("Issa", "The snow is gone,", "and the whole village", "is full of children."),
  sea: haiku("Buson", "The sea in spring,", "all day long it rises", "and falls, and rises."),
  candle: haiku("Buson", "One candle is lit", "with the flame of another.", "An evening in spring."),
  bucket: haiku("Chiyo-ni", "A morning glory", "has taken my well bucket.", "I borrow some water."),
  storehouse: haiku("Masahide", "The storehouse burned down.", "Nothing stands in the way now", "of the rising moon."),
  thief: haiku("Ryokan", "The thief forgot", "to take one thing with him:", "the moon in my window."),
});

/** What goes through somebody's head while they try to think of nothing. Tap it, and it's gone. icon: a picture from ON_HEADS in world.js, or none */
export const SILLY = Object.freeze([
  { says: "Did I lock the door?" },
  { says: "Is the cat bigger than yesterday?", icon: "cat" },
  { says: "Soup.", icon: "bowl" },
  { says: "Why is a radish white?", icon: "radish" },
  { says: "My left foot is asleep. Lucky foot." },
  { says: "Am I doing this right?" },
  { says: "What if the lamp goes out?" },
  { says: "I could eat a tangerine.", icon: "tangerine" },
  { says: "That thing I said three years ago." },
  { says: "Who feeds the frogs?" },
  { says: "Something smells of sardines.", icon: "sardine" },
  { says: "What's the weather doing? Weather things." },
  { says: "I'm not thinking of anything. That was a thought." },
  { says: "Where does the last train go?" },
  { says: "One sock is missing." },
  { says: "There was something I wanted to do." },
  { says: "Is that my towel?", icon: "towel" },
  { says: "Five more minutes. Or one. Or ten." },
]);
