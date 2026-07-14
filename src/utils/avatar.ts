const fruitAvatars = ["🍎", "🍊", "🍋", "🍇", "🫐", "🍓", "🍑", "🍉", "🥝", "🍒", "🍍", "🥭"];

export function getFruitEmoji(name?: string | null) {
  const seed = (name ?? "").trim();
  const index = seed ? seed.length % fruitAvatars.length : 0;
  return fruitAvatars[index];
}
