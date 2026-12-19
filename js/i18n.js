export const LANG_STORAGE_KEY = 'pomic_lang_v1';

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toLocaleDigits(lang, value) {
  const str = String(value);
  if (lang !== 'fa') return str;
  return str.replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

export function loadSavedLang() {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'fa' || saved === 'en') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'en';
}

export function saveLang(lang) {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors
  }
}

export const TRANSLATIONS = {
  en: {
    metaTitle: 'pomic: Multiplayer Color Memory & Emoji Mind-Games',
    metaDesc:
      'pomic is a multiplayer color memory and emoji mind-games arcade for 1 to 4 players with seeded room codes, Fair Showdown, and Trickster Duel.',
    brandHomeAria: 'pomic home',
    brandTag: 'Party Edition',
    headerToolsAria: 'Preferences and rules',
    langSwitchLabel: 'فارسی',
    langSwitchAria: 'Switch language to Persian',
    soundLabel: 'Sound',
    soundOnAria: 'Sound on (press M to mute)',
    soundOffAria: 'Sound off (press M to unmute)',
    rulesLabel: 'Rules',
    rulesAria: 'How to play',

    // Home
    heroTitleHtml: 'Remember the colors.<br />Outsmart the emojis.',
    heroLead:
      'A vibrant memory and mind-games showdown for 1 to 4 players. Race seeded rounds together or plant sneaky emoji traps for your friends.',
    partyChip: '2 to 4 players, local or synced',
    partyTitle: 'Party Multiplayer',
    partyDescHtml:
      'Compete in <strong>Fair Showdown</strong> for speed and streak multipliers, or play <strong>Trickster Duel</strong> where you extend the chain and plant emoji decoys for the next player.',
    createPartyBtn: 'Create Party Lobby',
    soloChip: '1 player',
    bestLabel: 'Best',
    resetBestBtn: 'Reset',
    resetBestConfirm: 'Sure?',
    resetBestDone: 'Reset ✓',
    resetBestAria: 'Reset best score',
    soloTitle: 'Solo Arcade',
    soloDesc:
      'Three hearts, rising speeds, combo multipliers, and earnable Peek replays. How high can you climb?',
    playSoloBtn: 'Play Solo Run',
    codeChip: 'Live cross-device rooms',
    codeTitle: 'Join via Room Code',
    codeDesc:
      'Enter your friend’s 4-character code to jump straight into their live room from any phone or computer.',
    codeInputLabel: '4-character room code',
    joinBtn: 'Join',
    joinCodeError: 'Enter a 4-character Room Code (e.g. K7M2).',

    // Lobby
    lobbyTitle: 'Party Lobby',
    lobbySubtitle: 'Customize your crew, mode, and room code.',
    roomCodeLabel: 'Room code',
    syncReady: 'Seeded Match Code Ready',
    syncLive: '🟢 {count} Tabs Synced Live',
    copyCode: 'Copy Code',
    copiedCode: 'Copied ✓',
    copyLink: 'Invite Link',
    copiedLink: 'Link Copied ✓',
    newCode: 'New Code',
    newCodeAria: 'Generate new room code',
    syncConnecting: 'Connecting…',
    syncOnlineCount: '🟢 Live · {count} joined',
    playersHeading: 'Players (2 to 4)',
    playersHint: 'Tap any avatar to switch character',
    hostTag: 'Host',
    youTag: 'You',
    onlineTag: 'Online',
    offlineTag: 'Reconnecting…',
    localTag: 'This device',
    playerTag: 'P{num}',
    playerNameLabel: 'Player Name',
    defaultPlayerName: 'Player {num}',
    changeAvatarAria: 'Change avatar for {name} (currently {avatar})',
    removePlayerAria: 'Remove {name}',
    addPlayer: 'Add Local Player',
    lobbyNeedPlayers: 'Share code {code} or add a local player to start (need 2+)',
    lobbyWaitHost: 'Waiting for host to start the match…',
    roomNotFound: 'Room {code} not found. Check the code and try again.',
    roomFull: 'Room {code} is full (4/4 players).',
    roomAlreadyStarted: 'Match already in progress in room {code}.',
    roomKicked: 'You were removed from room {code}.',
    roomServerFull: 'Too many active rooms right now. Try again shortly.',
    roomJoinInvalid: 'Enter a 4-character Room Code (e.g. K7M2).',
    chooseModeLegend: 'Choose Game Mode',
    fmtShowdownName: 'Fair Showdown',
    fmtShowdownTag: 'Points race',
    fmtShowdownDesc:
      'Equal-difficulty seeded sequences every round. Fast recall and streaks multiply your score.',
    fmtTricksterName: 'Trickster Duel',
    fmtTricksterTag: 'Pass and sabotage',
    fmtTricksterDesc:
      'Two hearts each. Repeat the shared chain, add one new color, and plant a sneaky emoji decoy for the next player.',
    matchLengthLegend: 'Match Length',
    rounds3: '3 rounds (Quick)',
    rounds5: '5 rounds (Championship)',
    backBtn: 'Back',
    launchMatchBtn: 'Launch Party Match',

    // Arena
    arenaHeading: 'pomic Game Arena',
    exitMatchBtn: 'Exit Match',
    scoreboardAria: 'Live scoreboard',
    progressAria: 'Sequence progress',
    roundBadge: 'Round {round} of {total}',
    tricksterBadge: 'Trickster · Chain {len}',
    soloBadge: 'Solo Arcade · Level {round}',
    streakBadge: '🔥 {streak} Streak · ×{mult}',
    livesAria: '{lives} of {max} lives remaining',
    leaderAria: 'Current leader',
    eliminatedTag: 'Eliminated',
    upNowTag: 'Up Now',
    youName: 'You',

    handoffTitle: '{name}’s Turn!',
    handoffYourTitle: 'Your Turn, {name}!',
    handoffWatchingTitle: '{name} is getting ready…',
    handoffTricksterTrap:
      'Chain of {len} · Watch out for planted emoji traps!',
    handoffTricksterClean:
      'Chain of {len} · Repeat it to plant your own trap!',
    handoffShowdown: 'Round {round} of {total} · {count} colors to master',
    imReadyBtn: 'I’m Ready!',
    spaceKey: 'Space',

    watchHeadline: '👀 Watch the glowing jewels…',
    watchSubline: 'Remember the colors — ignore the sneaky emojis!',
    repeatHeadline: '🎯 {name}, repeat the colors!',
    repeatSubline: 'Tap the jewels in order',
    spectateRepeatHeadline: '👀 Watching {name} replay…',
    spectateRepeatSubline: 'See if they don’t get tricked by the emojis!',
    spectateSabotageHeadline: '😈 {name} is picking the next trick…',
    spectateSabotageSubline: 'Brace yourself for their trap!',
    spectateTrapHeadline: '🤫 {name} is hiding an emoji decoy…',
    spectateTrapSubline: 'Good luck next turn!',
    skipTrapBtn: 'Skip Emoji Trap',
    peekLabel: 'Peek',
    peekAria: 'Replay sequence (Key P)',

    winEarnedSpeed: '+{earned} pts ({multPart}⚡ speed bonus!)',
    winEarnedMultPart: '×{mult} streak + ',
    winEarnedPlain: '+{earned} pts earned!',
    sabotageColorHeadline: '😈 Trickster Time! Add 1 color to the chain',
    sabotageColorSubline: 'Tap any jewel to extend the sequence for {name}',
    sabotageTrapHeadline: '🎭 Plant a sneaky emoji decoy for {name}!',
    sabotageTrapSubline: 'Tap a decoy jewel where an emoji will pop on the final beat',
    trapArmedHeadline: '🤫 Trap armed!',
    trapArmedSubline: 'Passing the spotlight…',

    mistakeStepNeeded: 'Step {step} needed {color}',
    mistakeEliminated: ' · Run terminated — no more progress!',
    mistakeSoloPenalty: ' · -{penalty} pts & stuck on Level {round}!',
    mistakeSoloZero: ' · Stuck on Level {round} — 0 pts!',
    mistakeParty: ' · 0 pts & streak wiped!',
    deltaOut: 'OUT! 💀',
    deltaNope: 'NOPE! 💀',

    colors: {
      red: 'Ruby',
      purple: 'Violet',
      green: 'Emerald',
      blue: 'Azure',
      orange: 'Amber',
    },
    padAria: {
      red: 'Red circle jewel',
      purple: 'Purple diamond jewel',
      green: 'Green triangle jewel',
      blue: 'Blue square jewel',
      orange: 'Orange star jewel',
    },

    // Podium
    soloHighScoreTitle: '🏆 New High Score!',
    soloHighScoreSub: 'Stalled out on Level {round} — not bad before you choked!',
    soloRoastedTitle: '💀 Roasted & Benched!',
    soloRoastedSub: '{roast} (Stopped on Level {round})',
    tryPartyBtn: 'Try Party Mode',
    tieTitle: '🤝 Photo-Finish Tie!',
    crownTitle: '{avatar} {name} Takes the Crown!',
    tricksterPodiumSub:
      'Survived a chain of {len} colors in Trickster Duel!',
    showdownPodiumSub: 'Completed {rounds} rounds in Room {code}',
    editLobbyBtn: 'Edit Party Lobby',
    rematchBtn: 'Play Rematch',
    podiumWaitHost: 'Waiting for host to start rematch or return to lobby…',
    homeBtn: 'Home',
    scoreLabel: 'Score',
    bestStreakLabel: 'Best Streak',
    medals: ['🥇 1st', '🥈 2nd', '🥉 3rd', '4th'],
    awardSoloBest: '🏆 New Personal Best',
    awardSoloZero: '🐠 Goldfish Memory',
    awardSoloAlmost: '🫠 Almost Had It',
    awardChamp: '👑 Grand Champion',
    awardSpeed: '⚡ Speed Demon',
    awardTrickster: '🎭 Master Trickster',
    awardFocus: '🧠 Iron Focus',
    awardStar: '🪩 Party Star',

    // Help Dialog
    helpTitle: 'How to Play pomic',
    helpCloseAria: 'Close rules',
    helpStep1Html:
      '<strong>Watch the Glowing Jewels:</strong> Memorize the order of colors that light up and chime.',
    helpStep2Html:
      '<strong>Ignore the Emoji Decoys:</strong> Sneaky comic emojis pop up over different jewels to trick your eyes.',
    helpStep3Html:
      '<strong>Repeat Fast for Bonuses:</strong> Tap the jewels (or press keys <kbd dir="ltr">1</kbd> to <kbd dir="ltr">5</kbd>) before the Speed Bonus gauge drains. Press <kbd dir="ltr">P</kbd> to use a <strong>Peek</strong> replay.',
    helpMode1Title: 'Fair Showdown (2 to 4 players)',
    helpMode1Desc:
      'Everyone faces equal-difficulty seeded rounds. Speed bonuses and streak multipliers crown the champion.',
    helpMode2Title: 'Trickster Duel (2 to 4 players)',
    helpMode2Desc:
      'Co-author one growing color chain. Repeat it, add one new color, and plant an emoji decoy trap for the next player.',
    helpMode3Title: 'Live Room Code',
    helpMode3Desc:
      'Share your 4-letter code or invite link so friends on any phone or computer join the exact same live match.',
    helpGotItBtn: 'Got It, Let’s Play!',

    winQuips: [
      'Nailed it! 🎉',
      'Emoji-proof focus! 😎',
      'Pure color magic! ✨',
      'Unstoppable! 🚀',
      'Laser sharp! 🎯',
      'Too smooth! 🪩',
    ],
    missQuips: [
      'A goldfish just called—it wants its memory back 🐠',
      'That emoji really had you fighting for your life 😭',
      'Bold strategy clicking a jewel that never even glowed 💀',
      'That high score is looking real safe today 🛋️',
      'Zero progress unlocked. Honestly impressive 👏',
      'Are we memorizing colors or just vibing randomly? 🎲',
      'Plot twist: you are supposed to click the RIGHT one 🫠',
      'Your streak just packed its bags and walked out 🧳',
      'Even the decoy emoji feels kinda bad for you 😬',
      'Nope! You are not getting past this level like that 🚧',
      'Brain.exe has stopped responding 💤',
      'Confidence: 100%. Accuracy: 0% 🎯',
    ],
    lastHeartRoasts: [
      'ONE heart left! Even my toaster is sweating for you 🍞',
      'Final heart! One more slip and you are benched 🪑',
      'Hanging by a thread… try actually watching this time 👀',
      'Last life! Your score is officially on life support 🚑',
    ],
    eliminatedRoasts: [
      'All out of hearts! Pack it up, champ 📦',
      'Knocked out! The emojis officially own you now 👻',
      'Run over! Maybe warm up by counting to 3 first? 😭',
      'Yeah, you are done here. No more points for you 🛑',
    ],
  },

  fa: {
    metaTitle: 'پامیک: بازی دورهمی حافظه رنگ و ایموجی‌های شیطون',
    metaDesc:
      'پامیک یه بازی باحال و چندنفره حافظه رنگ و سرکارگذاشتن با ایموجی برای ۱ تا ۴ نفره؛ با کد اتاق، رقابت برابر و دوئل کلک‌باز.',
    brandHomeAria: 'صفحه اصلی پامیک',
    brandTag: 'نسخه دورهمی',
    headerToolsAria: 'تنظیمات و راهنما',
    langSwitchLabel: 'EN',
    langSwitchAria: 'تغییر زبان به انگلیسی',
    soundLabel: 'صدا',
    soundOnAria: 'صدا روشن (کلید M برای بی‌صدا)',
    soundOffAria: 'صدا خاموش (کلید M برای صدا)',
    rulesLabel: 'راهنما',
    rulesAria: 'چطوری بازی کنیم؟',

    // Home
    heroTitleHtml: 'حواست به رنگ‌ها باشه،<br />ایموجی‌ها گولت نزنن!',
    heroLead:
      'یه بازی پرهیجان حافظه و کلک برای ۱ تا ۴ نفر. یا تو دورهای برابر با هم کل‌کل کنین، یا با ایموجی سرِ کارِ رفیقاتون رو بذارین!',
    partyChip: '۲ تا ۴ نفره · حضوری یا همگام',
    partyTitle: 'دورهمی چندنفره',
    partyDescHtml:
      'تو <strong>رقابت برابر</strong> با سرعت و بردهای پشت‌سرهم امتیاز جمع کن، یا تو <strong>دوئل کلک‌باز</strong> بازی رو سخت‌تر کن و با ایموجی برای نفر بعدی ضدحال بزن!',
    createPartyBtn: 'ساخت لابی دورهمی',
    soloChip: 'تک‌نفره',
    bestLabel: 'رکورد',
    resetBestBtn: 'صفر کن',
    resetBestConfirm: 'مطمئنی؟',
    resetBestDone: 'صفر شد ✓',
    resetBestAria: 'صفر کردن رکورد تک‌نفره',
    soloTitle: 'چالش تک‌نفره',
    soloDesc:
      'سه تا جون، سرعتی که هی تندتر می‌شه و فرصتِ یه نگاه دوباره! ببینیم تا کجا دووم میاری؟',
    playSoloBtn: 'شروع تک‌نفره',
    codeChip: 'اتاق زنده روی همه گوشی‌ها',
    codeTitle: 'ورود با کد اتاق',
    codeDesc:
      'کد ۴ حرفی رفیقت رو بزن تا از هر گوشی یا سیستمی مستقیم بپری تو همون اتاق زنده.',
    codeInputLabel: 'کد ۴ حرفی اتاق',
    joinBtn: 'برو تو',
    joinCodeError: 'یه کد ۴ حرفی بزن (مثلاً K7M2).',

    // Lobby
    lobbyTitle: 'لابی دورهمی',
    lobbySubtitle: 'بازیکنا، سبک بازی و کد اتاق رو بچین.',
    roomCodeLabel: 'کد اتاق',
    syncReady: 'کد بازی آماده‌ست',
    syncLive: '🟢 {count} تب با هم هماهنگن',
    copyCode: 'کپی کد',
    copiedCode: 'کپی شد ✓',
    copyLink: 'لینک دعوت',
    copiedLink: 'لینک کپی شد ✓',
    newCode: 'کد جدید',
    newCodeAria: 'ساختن یه کد جدید',
    syncConnecting: 'در حال اتصال…',
    syncOnlineCount: '🟢 آنلاین · {count} نفر تو اتاقن',
    playersHeading: 'بازیکنا (۲ تا ۴ نفر)',
    playersHint: 'بزن روی آواتار تا عوض شه',
    hostTag: 'میزبان',
    youTag: 'تو',
    onlineTag: 'آنلاین',
    offlineTag: 'دوباره وصل می‌شه…',
    localTag: 'همین گوشی',
    playerTag: 'نفر {num}',
    playerNameLabel: 'اسم بازیکن',
    defaultPlayerName: 'بازیکن {num}',
    changeAvatarAria: 'عوض کردن آواتار {name} (الان {avatar})',
    removePlayerAria: 'حذف {name}',
    addPlayer: 'اضافه کردن بازیکن روی همین گوشی',
    lobbyNeedPlayers: 'کد {code} رو بفرست یا یه نفر روی همین گوشی اضافه کن (حداقل ۲ نفر)',
    lobbyWaitHost: 'منتظریم میزبان بازی رو شروع کنه…',
    roomNotFound: 'اتاقی با کد {code} پیدا نشد! کد رو چک کن دوباره بزن.',
    roomFull: 'اتاق {code} پر شده (۴ از ۴).',
    roomAlreadyStarted: 'بازی تو اتاق {code} قبلاً شروع شده!',
    roomKicked: 'از اتاق {code} بیرون افتادی.',
    roomServerFull: 'الان اتاق‌ها پره، یه کم دیگه دوباره امتحان کن.',
    roomJoinInvalid: 'یه کد ۴ حرفی بزن (مثلاً K7M2).',
    chooseModeLegend: 'مدل بازی رو انتخاب کن',
    fmtShowdownName: 'رقابت برابر',
    fmtShowdownTag: 'امتیازی',
    fmtShowdownDesc:
      'مراحل برای همه عین همه. سرعت و بردهای پشت‌سرهم، امتیازت رو می‌ترکونه!',
    fmtTricksterName: 'دوئل کلک‌باز',
    fmtTricksterTag: 'کلک و ضدحال',
    fmtTricksterDesc:
      'هرکی دوتا جون داره. الگوی قبلی رو بزن، یه رنگ بذار روش و با یه ایموجی سرِ کارِ نفر بعدی رو بذار!',
    matchLengthLegend: 'چند دست بازی کنیم؟',
    rounds3: '۳ دست (سریع)',
    rounds5: '۵ دست (فینال)',
    backBtn: 'برگشت',
    launchMatchBtn: 'بزن بریم!',

    // Arena
    arenaHeading: 'میدون بازی پامیک',
    exitMatchBtn: 'خروج',
    scoreboardAria: 'جدول امتیازها',
    progressAria: 'مراحل زنجیره',
    roundBadge: 'دست {round} از {total}',
    tricksterBadge: 'کلک‌باز · {len} تایی',
    soloBadge: 'تک‌نفره · مرحله {round}',
    streakBadge: '🔥 {streak} تا پشت‌هم · ×{mult}',
    livesAria: '{lives} جون از {max} تا مونده',
    leaderAria: 'نفر اول فعلی',
    eliminatedTag: 'اوت شد',
    upNowTag: 'نوبتشه',
    youName: 'تو',

    handoffTitle: 'نوبت {name} رسید!',
    handoffYourTitle: 'نوبت توئه، {name}!',
    handoffWatchingTitle: '{name} داره آماده می‌شه…',
    handoffTricksterTrap:
      'الگوی {len} تایی · مواظب باش ایموجی سرکارت نذاره!',
    handoffTricksterClean:
      'الگوی {len} تایی · درست بزنی خودت تله می‌ذاری!',
    handoffShowdown: 'دست {round} از {total} · {count} تا رنگ پیش روته',
    imReadyBtn: 'حاضرم!',
    spaceKey: 'Space',

    watchHeadline: '👀 حواستو جمع کن، رنگا رو ببین…',
    watchSubline: 'ترتیب رنگا یادت نره — ایموجیا سرکارین!',
    repeatHeadline: '🎯 نوبت {name}ئه، بزن بریم!',
    repeatSubline: 'به ترتیب بزن رو جواهرا',
    spectateRepeatHeadline: '👀 ببینیم {name} درست می‌زنه؟',
    spectateRepeatSubline: 'یا قراره گول ایموجیا رو بخوره!',
    spectateSabotageHeadline: '😈 {name} داره رنگ بعدی رو می‌ذاره…',
    spectateSabotageSubline: 'آماده باش، کار داره سخت‌تر می‌شه!',
    spectateTrapHeadline: '🤫 {name} داره یه تله ایموجی می‌کاره…',
    spectateTrapSubline: 'دور بعدی حسابی حواستو جمع کن!',
    skipTrapBtn: 'بی‌خیال تله',
    peekLabel: 'یه نگاه',
    peekAria: 'یه بار دیگه ببین (کلید P)',

    winEarnedSpeed: '+{earned} امتیاز ({multPart}⚡ پاداش سرعت!)',
    winEarnedMultPart: 'ضریب ×{mult} + ',
    winEarnedPlain: '+{earned} امتیاز گرفتی!',
    sabotageColorHeadline: '😈 وقت شیطنته! یه رنگ دیگه بچسبون بهش',
    sabotageColorSubline: 'رو یه جواهر بزن تا کارِ {name} سخت‌تر شه',
    sabotageTrapHeadline: '🎭 یه ایموجی ضدحال برای {name} بذار!',
    sabotageTrapSubline: 'یه جواهر انتخاب کن تا ضرب آخر ایموجی بپره روش!',
    trapArmedHeadline: '🤫 تله آماده شد!',
    trapArmedSubline: 'بریم ببینیم نفر بعدی چی کار می‌کنه…',

    mistakeStepNeeded: 'رنگ {step}ام {color} بود',
    mistakeEliminated: ' · بازی تموم شد، دمت گرم!',
    mistakeSoloPenalty: ' · {penalty} امتیاز پرید و هنوز رو مرحله {round} گیر کردی!',
    mistakeSoloZero: ' · هنوز رو مرحله {round} گیر کردی — ۰ امتیاز!',
    mistakeParty: ' · صفر امتیاز، بردای پشت‌سرهمتم سوخت!',
    deltaOut: 'اوت! 💀',
    deltaNope: 'غلط! 💀',

    colors: {
      red: 'قرمز',
      purple: 'بنفش',
      green: 'سبز',
      blue: 'آبی',
      orange: 'نارنجی',
    },
    padAria: {
      red: 'جواهر دایره‌ای قرمز',
      purple: 'جواهر لوزی بنفش',
      green: 'جواهر مثلثی سبز',
      blue: 'جواهر مربعی آبی',
      orange: 'جواهر ستاره‌ای نارنجی',
    },

    // Podium
    soloHighScoreTitle: '🏆 رکوردت رو شکستی!',
    soloHighScoreSub: 'تا مرحله {round} رفتی — عالی بود، آخرش یکم هول شدی!',
    soloRoastedTitle: '💀 شرمنده، حذف شدی!',
    soloRoastedSub: '{roast} (مرحله {round})',
    tryPartyBtn: 'بریم دورهمی چندنفره',
    tieTitle: '🤝 دقیقاً مساوی شدین!',
    crownTitle: '{avatar} {name} بازی رو برد!',
    tricksterPodiumSub:
      'تو دوئل کلک‌باز از پس یه الگوی {len} تایی بر اومد!',
    showdownPodiumSub: '{rounds} دستِ داغ تو اتاق {code} تموم شد',
    editLobbyBtn: 'برگشت به لابی',
    rematchBtn: 'یه دست دیگه!',
    podiumWaitHost: 'منتظریم میزبان دست بعدی رو بزنه یا برگرده لابی…',
    homeBtn: 'صفحه اصلی',
    scoreLabel: 'امتیاز',
    bestStreakLabel: 'بیشترین برد پیاپی',
    medals: ['🥇 اول', '🥈 دوم', '🥉 سوم', 'چهارم'],
    awardSoloBest: '🏆 رکورد جدید زدی!',
    awardSoloZero: '🐠 حافظه سه‌ثانیه‌ای',
    awardSoloAlmost: '🫠 یکم دیگه مونده بود!',
    awardChamp: '👑 سلطان بازی',
    awardSpeed: '⚡ دست‌تندِ جمع',
    awardTrickster: '🎭 کلک‌باز اعظم',
    awardFocus: '🧠 اعصاب فولادی',
    awardStar: '🪩 نمک دورهمی',

    // Help Dialog
    helpTitle: 'چطوری پامیک بازی کنیم؟',
    helpCloseAria: 'بستن راهنما',
    helpStep1Html:
      '<strong>رنگا رو خوب ببین:</strong> ترتیب جواهرایی که روشن می‌شن و صدا می‌دن رو تو ذهنت بسپار.',
    helpStep2Html:
      '<strong>گول ایموجیا رو نخور:</strong> ایموجیای شیطون هی می‌پرن این‌ور و اون‌ور که حواست پرت شه، محلشون نذار!',
    helpStep3Html:
      '<strong>تند بزن تا جایزه بگیری:</strong> تا نوار سرعت خالی نشده رنگا رو به ترتیب بزن (یا کلیدهای <kbd dir="ltr">1</kbd> تا <kbd dir="ltr">5</kbd>). با <kbd dir="ltr">P</kbd> می‌تونی <strong>یه نگاه</strong> دیگه بندازی.',
    helpMode1Title: 'رقابت برابر (۲ تا ۴ نفر)',
    helpMode1Desc:
      'همه با همون درجه سختی جلو می‌رن. سرعت عمل و بردای پشت‌سرهم، قهرمان رو معلوم می‌کنه.',
    helpMode2Title: 'دوئل کلک‌باز (۲ تا ۴ نفر)',
    helpMode2Desc:
      'یه الگوی رنگی رو با هم می‌سازین. درست بزنی یه رنگ اضافه می‌کنی و یه ایموجی ضدحال برای نفر بعدی می‌کاری!',
    helpMode3Title: 'کد اتاق زنده',
    helpMode3Desc:
      'کد ۴ حرفی یا لینک دعوت رو بفرست تا رفیقات از هر گوشی یا سیستمی بیان تو همون بازی زنده.',
    helpGotItBtn: 'اوکیه، بریم بازی!',

    winQuips: [
      'ایول، ترکوندی! 🎉',
      'چشم عقاب، نه ایموجی‌بگیر! 😎',
      'دمت گرم، چه کردی! ✨',
      'اصلاً کسی حریفت نیست! 🚀',
      'مو لا درزش نمی‌رفت! 🎯',
      'تمیز و بی‌نقص، حال کردم! 🪩',
    ],
    missQuips: [
      'این حافظه با دو دقیقه سابقه کار از کار افتاد! 🐠',
      'یه ایموجی ساده قشنگ گذاشتت سر کار 😭',
      'این جواهر اصلاً روشن نشده بود، از خودت درآوردی؟ 💀',
      'خیالت راحت، رکوردت هنوز سر جاش خوابیده! 🛋️',
      'دستت درد نکنه، هیچی جلو نرفتی! 👏',
      'واقعاً حفظ کردی یا همین‌جوری شانسکی می‌زنی؟ 🎲',
      'قرار بود درستشو بزنی، نه هرچی اومد زیر دستت! 🫠',
      'کل زحمت و امتیازات دود شد رفت هوا! 🧳',
      'انصافاً ایموجیه هم خنده‌ش گرفت از این حرکت 😬',
      'نه بابا، با این فرمون به هیچ‌جا نمی‌رسی! 🚧',
      'یه لحظه اتصال مغز قطع شد انگار! 💤',
      'عجب اعتمادبه‌نفسی داشتی، فقط دقیقاً برعکس زدی! 🎯',
    ],
    lastHeartRoasts: [
      'فقط یه جون مونده! دست‌وپات نلرزه یه وقت 🍞',
      'آخرین فرصته، یه سوتی دیگه و رفتی کنار! 🪑',
      'رو لبه تیغی… این دفعه دیگه شوخی نداره 👀',
      'جون آخرته! دیگه جای اشتباه نداری رفیق 🚑',
    ],
    eliminatedRoasts: [
      'تموم شد و رفت! بندوبساطتو جمع کن قهرمان 📦',
      'اوت شدی! ایموجیا رسماً شستنت گذاشتن کنار 👻',
      'سوختی! اول یه نفس عمیق بکش بعد بیا 😭',
      'دیگه بسه، بیشتر از این آبروتو نبر 🛑',
    ],
  },
};

export function t(lang, key, vars = null) {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;
  let value = dict[key] ?? TRANSLATIONS.en[key] ?? key;
  if (typeof value !== 'string') return value;
  if (!vars) return value;
  return value.replace(/\{(\w+)\}/g, (_m, k) =>
    vars[k] !== undefined ? String(vars[k]) : ''
  );
}

export function applyStaticTranslations(lang) {
  const isFa = lang === 'fa';
  document.documentElement.lang = isFa ? 'fa' : 'en';
  document.documentElement.dir = isFa ? 'rtl' : 'ltr';
  document.title = t(lang, 'metaTitle');

  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) {
    metaDesc.setAttribute('content', t(lang, 'metaDesc'));
  }

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    const txt = t(lang, key);
    if (typeof txt === 'string') el.textContent = txt;
  });

  document.querySelectorAll('[data-i18n-html]').forEach((el) => {
    const key = el.getAttribute('data-i18n-html');
    const html = t(lang, key);
    if (typeof html === 'string') el.innerHTML = html;
  });

  document.querySelectorAll('[data-i18n-aria-label]').forEach((el) => {
    const key = el.getAttribute('data-i18n-aria-label');
    const txt = t(lang, key);
    if (typeof txt === 'string') el.setAttribute('aria-label', txt);
  });

  document.querySelectorAll('[data-i18n-pad-aria]').forEach((el) => {
    const color = el.getAttribute('data-i18n-pad-aria');
    const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;
    const txt = dict.padAria?.[color];
    if (txt) el.setAttribute('aria-label', txt);
  });
}
