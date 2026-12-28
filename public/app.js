const socket = io({ transports: ['websocket', 'polling'] });
const BASE_TITLE = 'GolpoGhor — Anonymous Chat';
const $ = (id) => document.getElementById(id);

const landingHeader = $('landingHeader'), landingView = $('landingView'), chatView = $('chatView'), groupView = $('groupView');
const messagesView = $('messagesView'), messagesListView = $('messagesListView'), dmThreadView = $('dmThreadView'), confessionView = $('confessionView');
const onlineCountTop = $('onlineCountTop'), onlineCountChat = $('onlineCountChat');
const tagInput = $('tagInput'), tagContainer = $('tagContainer'), startBtn = $('startBtn');
const messagesEl = $('messages'), statusText = $('statusText'), statusDot = $('statusDot'), typingIndicator = $('typingIndicator');
const actionBtn = $('actionBtn'), emojiBtn = $('emojiBtn'), emojiPicker = $('emojiPicker');
const voiceBtn = $('voiceBtn'), voiceRequestBanner = $('voiceRequestBanner');
const photoBtn = $('photoBtn'), photoInput = $('photoInput'), photoRequestBanner = $('photoRequestBanner');
const tttRequestBanner = $('tttRequestBanner'), funMenuBtn = $('funMenuBtn'), funDropdown = $('funDropdown');
const replyBar = $('replyBar'), replyBarWho = $('replyBarWho'), replyBarText = $('replyBarText');
const editBar = $('editBar'), editBarText = $('editBarText');
const msgInput = $('msgInput'), sendBtn = $('sendBtn'), reportBtn = $('reportBtn'), saveChatMenuBtn = $('saveChatMenuBtn'), addFriendMenuBtn = $('addFriendMenuBtn');
const moreMenuBtn = $('moreMenuBtn'), moreDropdown = $('moreDropdown');
const groupMessagesEl = $('groupMessages'), groupTitleText = $('groupTitleText'), groupMemberCount = $('groupMemberCount');
const groupMsgInput = $('groupMsgInput'), groupSendBtn = $('groupSendBtn'), leaveGroupBtn = $('leaveGroupBtn');
const groupReplyBar = $('groupReplyBar'), groupReplyWho = $('groupReplyWho'), groupReplyText = $('groupReplyText');
const groupNickInput = $('groupNickInput'), customGroupNameInput = $('customGroupNameInput');
const settingsOverlay = $('settingsOverlay'), settingsDrawer = $('settingsDrawer');
const autoConnectToggle = $('autoConnectToggle'), soundsToggle = $('soundsToggle'), langVal = $('langVal'), interestsStatus = $('interestsStatus');
const ageModal = $('ageModal'), privacyModal = $('privacyModal'), toast = $('toast'), blockedModal = $('blockedModal');
const recoveryModal = $('recoveryModal'), avatarModal = $('avatarModal');
const privateModal = $('privateModal'), groupsModal = $('groupsModal'), tttModal = $('tttModal');
const customTodModal = $('customTodModal'), customTodInput = $('customTodInput'), pickTruthBtn = $('pickTruthBtn'), pickDareBtn = $('pickDareBtn');
const photoPreviewModal = $('photoPreviewModal'), photoPreviewImg = $('photoPreviewImg'), viewOnceCheckbox = $('viewOnceCheckbox');
const photoViewerModal = $('photoViewerModal'), photoViewerImg = $('photoViewerImg'), photoViewerNote = $('photoViewerNote');
const tttGrid = $('tttGrid'), tttStatus = $('tttStatus'), tttRematchBtn = $('tttRematchBtn');
const dmReplyBar = $('dmReplyBar'), dmReplyWho = $('dmReplyWho'), dmReplyText = $('dmReplyText');
const dmPhotoInput = $('dmPhotoInput'), dmPhotoBtn = $('dmPhotoBtn'), dmVoiceBtn = $('dmVoiceBtn');

// Rude words prompt & warning modal
const rudePromptCard = $('rudePromptCard'), rudeUnsendBtn = $('rudeUnsendBtn'), rudeKeepBtn = $('rudeKeepBtn');
const rudeWarningModal = $('rudeWarningModal'), rudeWarnTitle = $('rudeWarnTitle'), rudeWarnDesc = $('rudeWarnDesc'), rudeWarnStrikePill = $('rudeWarnStrikePill'), closeRudeWarnBtn = $('closeRudeWarnBtn');

// Post-chat modal
const postChatModal = $('postChatModal'), postChatTitle = $('postChatTitle'), postChatSub = $('postChatSub');
const rateGoodBtn = $('rateGoodBtn'), rateBadBtn = $('rateBadBtn');
const talkAgainIncomingBox = $('talkAgainIncomingBox'), acceptTalkAgainBtn = $('acceptTalkAgainBtn'), declineTalkAgainBtn = $('declineTalkAgainBtn');
const postNewChatBtn = $('postNewChatBtn'), postTalkAgainBtn = $('postTalkAgainBtn'), postSaveChatBtn = $('postSaveChatBtn'), postHomeBtn = $('postHomeBtn');

const POPULAR_EMOJIS = ['😀','😂','🥰','😍','😎','🤔','😮','😢','😭','😡','👍','👏','❤️','🔥','✨','🎉','🙏','💯','🤝','👀','💀','🫶','🎵','☕'];
const REACTION_EMOJIS = ['❤️', '😂', '😮', '😢', '👍'];
const CUTE_AVATARS = ['🦊','🐼','🐱','🐶','🐰','🐨','🐯','🐸','🐧','🦄','🦉','🐙','🤖','👻','🌸'];
const AVATAR_GRADIENTS = ['linear-gradient(135deg,#0ea5e9,#10b981)','linear-gradient(135deg,#0ea5e9,#2563eb)','linear-gradient(135deg,#ec4899,#f43f5e)','linear-gradient(135deg,#6366f1,#8b5cf6)','linear-gradient(135deg,#f59e0b,#ea580c)'];

// Default region is now 'bd' for everyone (uses v2 key to override old 'worldwide' cache)
let tags = [], selectedMood = '', selectedRegion = localStorage.getItem('gg_region_v2') || 'bd';
let chatState = 'idle', confirmStop = false, typingTimeout = null, autoConnectTimer = null;
let currentChatIsPrivate = false, currentPartnerCountryShown = false;
let hasUnread = false, unreadCount = 0, titleFlashTimer = null, chatTranscript = [];
let myMsgSeq = 0, strangerMsgSeq = 0, lastPartnerAway = false, pendingActionAfterAge = null, customTodMode = 'truth';
let activeReply = null, editingMsg = null, pendingRudeMsgId = null;
let activeGroupReply = null, activeDmReply = null, currentGroupKey = null, currentGroupName = '';
let customGroupsList = [];
let voiceAllowed = false, voiceRequestPending = false, isRecording = false, cancelRecordingFlag = false;
let mediaRecorder = null, mediaStream = null, audioChunks = [], recordStartTime = 0, recordTimerInterval = null;
let dmIsRecording = false, dmRecorder = null, dmStream = null, dmAudioChunks = [], dmRecordStart = 0, dmRecordTimer = null;
const MAX_VOICE_SECONDS = 30;
let photoAllowed = false, photoRequestPending = false, pendingCompressedPhoto = '';
let tttBoard = Array(9).fill(''), tttMySymbol = 'X', tttMyTurn = false, tttGameOver = false;

const GUEST_ID_KEY = 'golpoghor_guest_id', ALIAS_KEY = 'golpoghor_friend_aliases', AVATAR_KEY = 'golpoghor_avatar';
let guestId = localStorage.getItem(GUEST_ID_KEY);
if (!guestId) { guestId = 'g_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); localStorage.setItem(GUEST_ID_KEY, guestId); }
let friendAliases = JSON.parse(localStorage.getItem(ALIAS_KEY) || '{}');
let myAvatar = localStorage.getItem(AVATAR_KEY) || '';
let currentPartnerGuestId = null;
let friendsState = { friends: [], incomingRequests: [], outgoingRequests: [], myNote: '', myAvatar: '', blocked: [], recoveryCode: '' };
let activeFriendId = null, msgSearchQuery = '', dmTypingTimeout = null;
let confessionsList = [], selectedConfTag = 'Story';
const openCommentIds = new Set();

let lang = localStorage.getItem('gg_lang') || 'en', themeMode = localStorage.getItem('gg_theme') || 'light', bubbleColor = localStorage.getItem('gg_bubble') || 'teal';
let soundsEnabled = localStorage.getItem('gg_sounds') !== '0', autoConnect = localStorage.getItem('gg_autoconnect') === '1';
soundsToggle.checked = soundsEnabled; autoConnectToggle.checked = autoConnect; groupNickInput.value = localStorage.getItem('gg_nick') || '';

function countryCodeToFlag(code = '') {
  const cc = String(code || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc)) return '🌍';
  return String.fromCodePoint(...[...cc].map((c) => 127397 + c.charCodeAt(0)));
}

// ==========================================
// MOBILE HAPTIC VIBRATION, SWIPE-TO-REPLY & VIEWPORT FIX
// ==========================================
function vibratePhone(pattern = 35) {
  try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (_) {}
}

function attachSwipeToReply(row, onSwipeReply) {
  let startX = 0, startY = 0, dx = 0, swiping = false;
  row.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1 || row.dataset.unsent === '1') return;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    dx = 0; swiping = false;
    row.style.transition = 'none';
  }, { passive: true });
  row.addEventListener('touchmove', (e) => {
    if (e.touches.length !== 1 || row.dataset.unsent === '1') return;
    const diffX = e.touches[0].clientX - startX;
    const diffY = e.touches[0].clientY - startY;
    if (!swiping) {
      if (Math.abs(diffY) > Math.abs(diffX)) return;
      if (diffX > 14) swiping = true;
    }
    if (swiping && diffX > 0) {
      dx = Math.min(diffX, 66);
      row.style.transform = `translateX(${dx}px)`;
    }
  }, { passive: true });
  const finish = () => {
    row.style.transition = 'transform 0.18s ease';
    row.style.transform = 'translateX(0)';
    if (swiping && dx >= 46) {
      vibratePhone(25);
      onSwipeReply();
    }
    swiping = false; dx = 0;
  };
  row.addEventListener('touchend', finish, { passive: true });
  row.addEventListener('touchcancel', finish, { passive: true });
}

function scrollToBottom(el, force = false) {
  if (!el) return;
  const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 140;
  if (force || nearBottom) requestAnimationFrame(() => { el.scrollTop = el.scrollHeight; });
}

function syncViewportHeight() {
  const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  document.documentElement.style.setProperty('--vvh', `${vh}px`);
  if (chatView.style.display === 'flex') scrollToBottom(messagesEl, true);
  if (groupView.style.display === 'flex') scrollToBottom(groupMessagesEl, true);
  if (dmThreadView.classList.contains('open')) scrollToBottom($('dmMessages'), true);
}

if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', syncViewportHeight);
  window.visualViewport.addEventListener('scroll', syncViewportHeight);
}
window.addEventListener('resize', syncViewportHeight);
syncViewportHeight();

[msgInput, groupMsgInput, $('dmInput')].forEach((inp) => {
  if (inp) inp.addEventListener('focus', () => setTimeout(syncViewportHeight, 120));
});

// ==========================================
// I18N (EN & BN)
// ==========================================
const i18n = {
  en: {
    online: 'online', inRoom: 'in room', leave: 'Leave', badge: 'No Login · 100% Anonymous',
    title: 'Talk to a Stranger', subtitle: 'Instant one-on-one anonymous chat. No accounts, no sign-up—just tap and start talking.',
    trust1: '🔒 No Sign-up', trust2: '⚡ Instant Match', trust3: '🛡️ Safe Filter',
    regionLabel: 'Location Preference', regionWorldwide: 'Worldwide', regionBd: 'Only Bangladesh',
    moodLabel: 'Your Mood (optional)', moodBored: 'Bored', moodLateNight: 'Late Night', moodAdvice: 'Need Advice', moodFunny: 'Funny',
    tagsLabel: 'Your Interests (optional, press Enter)', startBtn: 'Start Chatting',
    privateRoomBtn: 'Private', groupRoomsBtn: 'Groups', confessionBtn: 'Wall',
    ephemeralNote: '🛡️ Chats are deleted the moment you both leave. No accounts, no history.',
    privateRoomDesc: 'Create a secret code or direct link to share with your friend.', createCodeBtn: 'Create Secret Code',
    copyCode: 'Copy Code', copyLink: 'Copy Direct Link', waitingFriend: 'Waiting for your friend to join...',
    orDivider: '— OR —', joinBtn: 'Join', createBtn: 'Create',
    groupModalDesc: 'Pick a nickname, join a room, or create your own!', grpAdda: 'Late Night Adda', grpCricket: 'Cricket Fan Club', grpAnime: 'Anime & Manga', grpStudy: 'Study & Career',
    rules: 'Be respectful. You must be 18+ to use this chat.', privacyLink: 'Terms & Privacy Policy',
    report: 'Report Stranger', saveChat: 'Save Chat (.txt)', saveChatDesc: 'Download current chat transcript', saveChatShort: 'Save Chat', chatSaved: 'Chat saved!', noChatToSave: 'No messages to save yet.',
    addFriend: 'Add Friend', alreadyFriends: '✅ Friends', messagesTitle: 'Messages', newRequests: 'New message requests',
    unfriend: 'Unfriend', blockedTitle: 'Blocked Users', noBlocked: 'No blocked users.', unblock: 'Unblock',
    blockConfirm: 'Block this user? They will be removed from friends and cannot message you.',
    notePrompt: 'Share a 24h note (leave empty to clear):', noteUpdated: 'Note updated!', unsentText: 'Message unsent',
    nickPrompt: 'Set your nickname:', nickUpdated: 'Nickname updated!', friendRenamed: 'Friend name updated!', renamePrompt: 'Enter custom name for this friend:',
    activeNow: 'Active now', offline: 'Offline', noFriends: 'No messages yet. Add a friend from chat!', newMessageTab: 'New message',
    you: 'You', stranger: 'Stranger', share: 'Share GolpoGhor', shareDesc: 'Invite friends to chat', backHome: 'Edit Interests',
    settings: 'Settings', light: 'Light', dark: 'Dark', auto: 'Phone', chatSection: 'CHAT PREFERENCES', moreSection: 'MORE',
    bubbleColor: 'Bubble Color', bubbleColorDesc: 'Choose your chat color', matchInterests: 'Match by interests', matchInterestsDesc: 'Tap to add or change tags',
    autoConnect: 'Auto-connect', autoConnectDesc: 'Find next stranger when chat ends', sounds: 'Sounds', soundsDesc: 'Beep alerts on match & message',
    language: 'Language', helpSafety: 'Help & safety', seen: 'Seen', sent: 'Sent', dmTyping: 'Typing',
    away: 'Stranger is away.', back: 'Stranger is back.',
    icebreakers: ['👋 Hey! How is it going?', '📍 Where are you from?', '🎵 Suggest a good song!', '🤔 Ask me anything'],
    searching: 'Looking for someone...', searchingSub: 'Finding a live match for you',
    connectedStatus: 'Connected to a stranger', privateStatus: 'Private Room Connected',
    connected: 'Connected to a stranger. Say hi!', privateConnected: '🔐 Connected to your Private Room!',
    commonPrefix: 'Common interests: ', moodPrefix: 'Matched mood: ',
    disconnected: 'Stranger has disconnected.', youDisconnected: 'You have disconnected.', typing: 'Stranger is typing',
    stop: 'Stop', really: 'Really?', newChat: 'Next', placeholder: 'Type a message...',
    editingMsg: '✏️ Editing message', editedLabel: '(edited)',
    rudeCardTitle: 'Your message has rude words', rudeCardDesc: 'The other person sees it blurred. You can unsend it now.',
    unsendBtn: 'Unsend', keepItBtn: 'Keep it',
    rudeWarnTitle: 'Community Warning', rudeWarnDesc: 'Rude or 18+ words are not allowed here. Your message has been automatically unsent for safety.',
    rudeWarnEndedDesc: 'Chat ended due to repeated rude or 18+ words.', understandBtn: 'I Understand',
    tapToShowRude: '⚠️ Hidden rude message · Tap to view', msgAutoUnsent: 'Message auto-unsent for safety',
    chatEndedTitle: 'Chat Ended', chatEndedSub: 'How was your conversation with this stranger?',
    rateGood: 'Good Chat', rateBad: 'Not Great', ratingThanks: 'Thanks for your feedback!',
    talkAgainIncomingText: '✨ Stranger wants to talk again!', newChatBtn: 'New Chat', talkAgainBtn: 'Talk Again',
    talkAgainWaiting: 'Waiting...', talkAgainUnavailable: 'Stranger already left.', talkAgainDeclined: 'Stranger declined to talk again.',
    homeBtn: 'Home',
    ageTitle: 'Before You Start (18+)', ageDesc: 'To keep GolpoGhor safe and enjoyable, please confirm:',
    rule1: 'You are at least 18 years old.', rule2: 'No harassment, hate speech, or spam links.', rule3: 'Never share personal info.', rule4: 'Chats are deleted the moment you both leave.',
    cancel: 'Cancel', agreeBtn: "I'm 18+ & Agree", privacyTitle: 'Terms & Privacy',
    privacyBody1: 'GolpoGhor does not require registration. Random 1-on-1 chats are deleted the moment you both leave.',
    privacyBody2: 'IP addresses are temporarily held in memory only for anti-spam and abuse reporting enforcement.',
    close: 'Close', copied: 'Copied to clipboard!',
    voiceReqPrompt: 'Stranger wants to send voice messages.', accept: 'Accept', decline: 'Decline',
    voiceReqSent: '🎤 Voice request sent. Waiting for stranger...', voiceReqAlready: 'Voice request already sent...',
    voiceEnabledMsg: '🎤 Voice messaging enabled! Tap 🎤 to record.', voiceDeclinedMsg: 'Stranger declined voice messaging.',
    micDenied: 'Microphone permission denied!', voiceLabel: 'Voice message',
    photoReqPrompt: 'Stranger wants to share photos.', photoReqSent: '📷 Photo request sent. Waiting for stranger...',
    photoReqAlready: 'Photo request already sent...', photoEnabledMsg: '📷 Photo sharing enabled! Tap 📷 to send.',
    photoDeclinedMsg: 'Stranger declined photo sharing.', sendPhotoTitle: 'Send Photo', viewOnceTitle: 'View Once',
    viewOnceDesc: 'Disappears right after opening', sendBtnText: 'Send', viewOnceTap: 'Photo · Tap to view once',
    viewOnceSent: 'Photo (View Once)', viewOnceOpened: 'Opened', viewOnceViewerNote: 'View Once — disappears when closed',
    photoError: 'Could not read that image.', tapToReveal: '👁️ Tap to reveal photo',
    todTruth: 'Truth', todDare: 'Dare', todRandom: 'Random T/D', todCustom: 'Custom T/D',
    customTodTitle: 'Custom Truth or Dare', customTodPlaceholder: 'Write your own question or dare...',
    customByYou: '✍️ Written by You', customByStranger: '✍️ Written by Stranger',
    playTtt: 'Tic-Tac-Toe', tttInvitePrompt: 'Stranger invited you to play Tic-Tac-Toe!', tttInviteSent: '🎮 Tic-Tac-Toe invite sent!',
    tttDeclined: 'Stranger declined Tic-Tac-Toe.', rematch: 'Rematch', yourTurn: 'Your turn', strangerTurn: "Stranger's turn",
    youWon: '🎉 You Won!', strangerWon: '😢 Stranger Won!', drawGame: '🤝 It is a Draw!', replyingTo: 'Replying to ',
    joinedGroup: 'joined the room', leftGroup: 'left the room',
    recoveryTitle: 'Secret Recovery Code', recoveryDesc: 'Backup or restore friends',
    recoveryInfo: 'Save this secret code! If you switch phones or clear browser data, enter it below to get all your friends & messages back.',
    restoreDivider: '— RESTORE FROM CODE —', restoreBtn: 'Restore', chooseAvatar: 'Choose Your Avatar', useInitials: 'Use Initials',
    confessionTitle: 'Golpo Wall', postBtn: 'Post', noConfessions: 'No confessions yet. Be the first to post!',
    commentsBtn: 'Comments', writeComment: 'Write an anonymous comment...',
    installAppTitle: 'Install GolpoGhor App', installAppSub: 'Faster access & better notifications', installBtn: 'Install'
  },
  bn: {
    online: 'অনলাইন', inRoom: 'জন আছে', leave: 'বের হও', badge: 'লগইন ছাড়াই · ১০০% অ্যানোনিমাস',
    title: 'অপরিচিত কারো সাথে গল্প করুন', subtitle: 'কোনো অ্যাকাউন্ট বা লগইনের ঝামেলা ছাড়াই সরাসরি অ্যানোনিমাস চ্যাট শুরু করুন।',
    trust1: '🔒 লগইন লাগে না', trust2: '⚡ ফাস্ট ম্যাচিং', trust3: '🛡️ সেফটি ফিল্টার',
    regionLabel: 'লোকেশন বেছে নিন', regionWorldwide: 'ওয়ার্ল্ডওয়াইড', regionBd: 'শুধু বাংলাদেশ',
    moodLabel: 'তোমার মুড (ঐচ্ছিক)', moodBored: 'বোরিং', moodLateNight: 'রাতের আড্ডা', moodAdvice: 'পরামর্শ চাই', moodFunny: 'ফানি',
    tagsLabel: 'আপনার ইন্টারেস্ট (ঐচ্ছিক, Enter চাপুন)', startBtn: 'চ্যাট শুরু করুন',
    privateRoomBtn: 'প্রাইভেট', groupRoomsBtn: 'গ্রুপস', confessionBtn: 'ওয়াল',
    ephemeralNote: '🛡️ আপনারা দুজন লিভ করলেই চ্যাট সাথে সাথে ডিলিট হয়ে যাবে। কোনো হিস্ট্রি থাকে না।',
    privateRoomDesc: 'সিক্রেট কোড বা ডিরেক্ট লিংক বানিয়ে বন্ধুকে পাঠাও।', createCodeBtn: 'সিক্রেট কোড বানাও',
    copyCode: 'কোড কপি', copyLink: 'লিংক কপি', waitingFriend: 'তোমার বন্ধুর জয়েন করার অপেক্ষা চলছে...',
    orDivider: '— অথবা —', joinBtn: 'জয়েন', createBtn: 'বানাও',
    groupModalDesc: 'নিকনেম দাও, রুমে ঢোকো বা নিজের রুম বানাও!', grpAdda: 'রাতের আড্ডা', grpCricket: 'ক্রিকেট আড্ডা', grpAnime: 'অ্যানিমে জোন', grpStudy: 'পড়াশোনা ও ক্যারিয়ার',
    rules: 'ভদ্রতা বজায় রাখুন। চ্যাটটি ১৮+ ইউজারদের জন্য।', privacyLink: 'নিয়মাবলী ও প্রাইভেসি পলিসি',
    report: 'রিপোর্ট করুন', saveChat: 'চ্যাট সেভ (.txt)', saveChatDesc: 'বর্তমান চ্যাট ডাউনলোড করুন', saveChatShort: 'চ্যাট সেভ', chatSaved: 'চ্যাট সেভ হয়েছে!', noChatToSave: 'সেভ করার মতো কোনো মেসেজ নেই।',
    addFriend: 'অ্যাড ফ্রেন্ড', alreadyFriends: '✅ ফ্রেন্ডস', messagesTitle: 'মেসেজ', newRequests: 'নতুন মেসেজ রিকোয়েস্ট',
    unfriend: 'আনফ্রেন্ড', blockedTitle: 'ব্লক লিস্ট', noBlocked: 'কাউকে ব্লক করা হয়নি।', unblock: 'আনব্লক',
    blockConfirm: 'এই ইউজারকে ব্লক করবে? সে ফ্রেন্ড লিস্ট থেকে সরে যাবে এবং মেসেজ দিতে পারবে না।',
    notePrompt: '২৪ ঘণ্টার নোট লেখো (মুছতে খালি রাখো):', noteUpdated: 'নোট আপডেট হয়েছে!', unsentText: 'মেসেজ আনসেন্ড করা হয়েছে',
    nickPrompt: 'তোমার নিকনেম লেখো:', nickUpdated: 'নিকনেম আপডেট হয়েছে!', friendRenamed: 'ফ্রেন্ডের নাম বদলেছে!', renamePrompt: 'ফ্রেন্ডের নতুন নাম দাও:',
    activeNow: 'অ্যাক্টিভ আছে', offline: 'অফলাইন', noFriends: 'এখনো কোনো ফ্রেন্ড নেই। চ্যাট থেকে অ্যাড করো!', newMessageTab: 'নতুন মেসেজ',
    you: 'আপনি', stranger: 'স্ট্রেঞ্জার', share: 'লিংক শেয়ার করুন', shareDesc: 'বন্ধুদের সাথে শেয়ার করুন', backHome: 'ইন্টারেস্ট বদলান',
    settings: 'সেটিংস', light: 'লাইট', dark: 'ডার্ক', auto: 'ফোন', chatSection: 'চ্যাট প্রেফারেন্স', moreSection: 'আরও',
    bubbleColor: 'বাবল কালার', bubbleColorDesc: 'চ্যাট বাবলের রঙ বেছে নাও', matchInterests: 'ইন্টারেস্ট ম্যাচিং', matchInterestsDesc: 'ট্যাগ যোগ বা পরিবর্তন করুন',
    autoConnect: 'অটো-কানেক্ট', autoConnectDesc: 'চ্যাট শেষ হলে অটো নতুন স্ট্রেঞ্জার খুঁজবে', sounds: 'সাউন্ড', soundsDesc: 'মেসেজ এলে হালকা সাউন্ড হবে',
    language: 'ভাষা', helpSafety: 'হেল্প ও সেফটি', seen: 'দেখেছে', sent: 'পাঠানো হয়েছে', dmTyping: 'টাইপ করছে',
    away: 'স্ট্রেঞ্জার এখন বাইরে আছেন।', back: 'স্ট্রেঞ্জার ফিরে এসেছেন।',
    icebreakers: ['👋 হাই! কেমন আছো?', '📍 কোন জেলা থেকে?', '🎵 একটা ভালো গান সাজেস্ট করো', '🤔 যেকোনো প্রশ্ন করো'],
    searching: 'স্ট্রেঞ্জার খোঁজা হচ্ছে...', searchingSub: 'আপনার জন্য একজন ম্যাচ খোঁজা হচ্ছে',
    connectedStatus: 'স্ট্রেঞ্জারের সাথে কানেক্টেড', privateStatus: 'প্রাইভেট রুম কানেক্টেড',
    connected: 'একজন স্ট্রেঞ্জারের সাথে কানেক্ট হয়েছেন। হাই বলুন!', privateConnected: '🔐 প্রাইভেট রুমে কানেক্ট হয়েছেন!',
    commonPrefix: 'কমন ইন্টারেস্ট: ', moodPrefix: 'ম্যাচড মুড: ',
    disconnected: 'স্ট্রেঞ্জার ডিসকানেক্ট করে দিয়েছেন।', youDisconnected: 'আপনি চ্যাট শেষ করেছেন।', typing: 'স্ট্রেঞ্জার টাইপ করছেন',
    stop: 'থামুন', really: 'নিশ্চিত?', newChat: 'নেক্সট', placeholder: 'মেসেজ লিখুন...',
    editingMsg: '✏️ মেসেজ এডিট করছেন', editedLabel: '(এডিটেড)',
    rudeCardTitle: 'আপনার মেসেজে খারাপ শব্দ আছে', rudeCardDesc: 'অপর পাশের ইউজার এটি ব্লার দেখছে। আপনি চাইলে এখনই আনসেন্ড করতে পারেন।',
    unsendBtn: 'আনসেন্ড', keepItBtn: 'রেখে দিন (Keep it)',
    rudeWarnTitle: 'সতর্কবার্তা (Warning)', rudeWarnDesc: 'এখানে গালাগালি বা ১৮+ শব্দ নিষেধ। নিরাপত্তার জন্য আপনার মেসেজটি অটোমেটিক আনসেন্ড করা হয়েছে।',
    rudeWarnEndedDesc: 'বারবার খারাপ শব্দ ব্যবহারের কারণে চ্যাট শেষ করে দেওয়া হয়েছে।', understandBtn: 'বুঝেছি',
    tapToShowRude: '⚠️ খারাপ শব্দ · দেখতে ট্যাপ করুন', msgAutoUnsent: 'নিরাপত্তার জন্য মেসেজ অটো-আনসেন্ড করা হয়েছে',
    chatEndedTitle: 'চ্যাট শেষ হয়েছে', chatEndedSub: 'স্ট্রেঞ্জারের সাথে কথা বলে কেমন লাগলো?',
    rateGood: 'ভালো লেগেছে', rateBad: 'ভালো লাগেনি', ratingThanks: 'আপনার মতামতের জন্য ধন্যবাদ!',
    talkAgainIncomingText: '✨ স্ট্রেঞ্জার আবার কথা বলতে চাইছে!', newChatBtn: 'নতুন চ্যাট', talkAgainBtn: 'আবার কথা বলুন',
    talkAgainWaiting: 'অপেক্ষা চলছে...', talkAgainUnavailable: 'স্ট্রেঞ্জার ইতিমধ্যে চলে গেছেন।', talkAgainDeclined: 'স্ট্রেঞ্জার রিকোয়েস্ট বাতিল করেছেন।',
    homeBtn: 'হোম',
    ageTitle: 'শুরু করার আগে (১৮+)', ageDesc: 'নিরাপদ পরিবেশ রাখতে নিচের নিয়মগুলো নিশ্চিত করুন:',
    rule1: 'আপনার বয়স কমপক্ষে ১৮ বছর।', rule2: 'কোনো গালাগালি, হয়রানি বা স্প্যাম লিংক নয়।', rule3: 'নিজের ব্যক্তিগত তথ্য শেয়ার করবেন না।', rule4: 'দুজন লিভ করলেই চ্যাট সাথে সাথে ডিলিট হয়ে যাবে।',
    cancel: 'বাতিল', agreeBtn: 'আমি ১৮+ ও সম্মত', privacyTitle: 'নিয়মাবলী ও প্রাইভেসি',
    privacyBody1: 'গল্পঘরে কোনো অ্যাকাউন্ট লাগে না। র‍্যান্ডম চ্যাট দুজন লিভ করলেই মুছে যায়।',
    privacyBody2: 'শুধুমাত্র স্প্যাম ও রিপোর্ট নিয়ন্ত্রণের জন্য সাময়িকভাবে মেমোরিতে IP ট্র্যাক করা হয়।',
    close: 'বন্ধ করুন', copied: 'কপি হয়েছে!',
    voiceReqPrompt: 'স্ট্রেঞ্জার ভয়েস মেসেজ পাঠাতে চান।', accept: 'এক্সেপ্ট', decline: 'বাতিল',
    voiceReqSent: '🎤 ভয়েস রিকোয়েস্ট গেছে। এক্সেপ্টের অপেক্ষা করুন...', voiceReqAlready: 'রিকোয়েস্ট আগেই পাঠানো হয়েছে...',
    voiceEnabledMsg: '🎤 ভয়েস মেসেজ চালু! এখন 🎤 চেপে রেকর্ড করুন।', voiceDeclinedMsg: 'স্ট্রেঞ্জার ভয়েস রিকোয়েস্ট বাতিল করেছেন।',
    micDenied: 'মাইক্রোফোন পারমিশন দেওয়া হয়নি!', voiceLabel: 'ভয়েস মেসেজ',
    photoReqPrompt: 'স্ট্রেঞ্জার ছবি পাঠাতে চান।', photoReqSent: '📷 ছবির রিকোয়েস্ট গেছে। এক্সেপ্টের অপেক্ষা করুন...',
    photoReqAlready: 'ছবির রিকোয়েস্ট আগেই পাঠানো হয়েছে...', photoEnabledMsg: '📷 ছবি শেয়ারিং চালু! এখন 📷 চেপে ছবি পাঠান।',
    photoDeclinedMsg: 'স্ট্রেঞ্জার ছবির রিকোয়েস্ট বাতিল করেছেন।', sendPhotoTitle: 'ছবি পাঠান', viewOnceTitle: 'View Once (একবার দেখা যাবে)',
    viewOnceDesc: 'একবার দেখার পরই ছবিটা মুছে যাবে', sendBtnText: 'পাঠান', viewOnceTap: 'ছবি · দেখতে ট্যাপ করুন',
    viewOnceSent: 'ছবি (View Once)', viewOnceOpened: 'দেখা হয়ে গেছে', viewOnceViewerNote: 'View Once — বন্ধ করলেই ছবিটা মুছে যাবে',
    photoError: 'ছবিটা লোড করা যায়নি।', tapToReveal: '👁️ ছবি দেখতে ট্যাপ করো',
    todTruth: 'ট্রুথ (Truth)', todDare: 'ডেয়ার (Dare)', todRandom: 'র‍্যান্ডম T/D', todCustom: 'নিজে লেখো (Custom)',
    customTodTitle: 'নিজের মতো Truth বা Dare', customTodPlaceholder: 'তোমার নিজের প্রশ্ন বা চ্যালেঞ্জ লেখো...',
    customByYou: '✍️ তুমি লিখেছো', customByStranger: '✍️ স্ট্রেঞ্জার লিখেছে',
    playTtt: 'কাটাকুটি গেম', tttInvitePrompt: 'স্ট্রেঞ্জার তোমার সাথে কাটাকুটি খেলতে চায়!', tttInviteSent: '🎮 কাটাকুটি খেলার ইনভাইট পাঠানো হয়েছে!',
    tttDeclined: 'স্ট্রেঞ্জার গেম ইনভাইট বাতিল করেছেন।', rematch: 'আবার খেলো', yourTurn: 'তোমার চাল', strangerTurn: 'স্ট্রেঞ্জারের চাল',
    youWon: '🎉 তুমি জিতেছো!', strangerWon: '😢 স্ট্রেঞ্জার জিতেছে!', drawGame: '🤝 ম্যাচ ড্র!', replyingTo: 'রিপ্লাই: ',
    joinedGroup: 'রুমে জয়েন করেছে', leftGroup: 'রুম থেকে বের হয়েছে',
    recoveryTitle: 'সিক্রেট রিকভারি কোড', recoveryDesc: 'ফ্রেন্ডলিস্ট ব্যাকআপ বা রিস্টোর',
    recoveryInfo: 'এই কোডটা সেভ রাখো! ফোন বদলালে বা ব্রাউজার ক্লিয়ার করলে এখানে কোড বসিয়ে সব ফ্রেন্ড ও মেসেজ ফেরত পাবে।',
    restoreDivider: '— কোড দিয়ে রিস্টোর —', restoreBtn: 'রিস্টোর', chooseAvatar: 'অ্যাভাটার বেছে নাও', useInitials: 'নামের অক্ষর',
    confessionTitle: 'গল্প ওয়াল', postBtn: 'পোস্ট', noConfessions: 'এখনো কোনো পোস্ট নেই। তুমিই প্রথম লেখো!',
    commentsBtn: 'কমেন্ট', writeComment: 'অ্যানোনিমাস কমেন্ট লেখো...',
    installAppTitle: 'GolpoGhor অ্যাপ ইনস্টল করো', installAppSub: 'দ্রুত অ্যাক্সেস ও ভালো নোটিফিকেশন', installBtn: 'ইনস্টল'
  }
};

const t = (k) => i18n[lang][k] || i18n.en[k] || k;
const showToast = (m) => { toast.textContent = m; toast.classList.add('show'); setTimeout(() => toast.classList.remove('show'), 2200); };
const requireAge = (cb) => localStorage.getItem('ts_age_ok') === '1' ? cb() : (pendingActionAfterAge = cb, ageModal.classList.add('open'));
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

const getMyNick = () => groupNickInput.value.trim() || localStorage.getItem('gg_nick') || 'Guest';
const registerGuest = () => socket.emit('guest_register', { guestId, nickname: getMyNick(), avatar: myAvatar });
socket.on('connect', () => {
  registerGuest();
  if (chatState === 'searching') {
    socket.emit('find_stranger', { tags, mood: selectedMood, region: selectedRegion });
  }
  if (messagesView.classList.contains('open') && activeFriendId) {
    socket.emit('dm_history', { guestId, friendId: activeFriendId });
    socket.emit('dm_mark_seen', { guestId, friendId: activeFriendId });
  }
});

// ==========================================
// RUDE WORDS CARD & WARNING POPUP
// ==========================================
function hideRudePrompt() {
  pendingRudeMsgId = null;
  rudePromptCard.classList.remove('open');
}

rudeUnsendBtn.addEventListener('click', () => {
  if (!pendingRudeMsgId) return hideRudePrompt();
  socket.emit('unsend_message', { id: pendingRudeMsgId });
  hideRudePrompt();
});

rudeKeepBtn.addEventListener('click', () => {
  if (!pendingRudeMsgId) return hideRudePrompt();
  socket.emit('keep_rude_message', { id: pendingRudeMsgId });
  hideRudePrompt();
});

closeRudeWarnBtn.addEventListener('click', () => rudeWarningModal.classList.remove('open'));
rudeWarningModal.addEventListener('click', (e) => { if (e.target === rudeWarningModal) rudeWarningModal.classList.remove('open'); });

// ==========================================
// REGION SELECTOR (DEFAULT BD) & POST-CHAT MODAL
// ==========================================
function syncRegionUI() {
  document.querySelectorAll('.region-btn').forEach((b) => b.classList.toggle('active', b.dataset.region === selectedRegion));
}
document.querySelectorAll('.region-btn').forEach((btn) => btn.addEventListener('click', () => {
  selectedRegion = btn.dataset.region === 'worldwide' ? 'worldwide' : 'bd';
  localStorage.setItem('gg_region_v2', selectedRegion);
  syncRegionUI();
}));
syncRegionUI();

function openPostChatModal(endedBy = 'stranger') {
  postChatTitle.textContent = endedBy === 'you' ? t('youDisconnected') : t('chatEndedTitle');
  postChatSub.textContent = t('chatEndedSub');
  rateGoodBtn.classList.remove('selected');
  rateBadBtn.classList.remove('selected-bad');
  rateGoodBtn.disabled = rateBadBtn.disabled = false;
  talkAgainIncomingBox.style.display = 'none';
  postTalkAgainBtn.disabled = false;
  postTalkAgainBtn.innerHTML = `🔄 <span>${t('talkAgainBtn')}</span>`;
  postSaveChatBtn.style.display = chatTranscript.length ? 'inline-flex' : 'none';
  postChatModal.classList.add('open');
}
function closePostChatModal() { postChatModal.classList.remove('open'); talkAgainIncomingBox.style.display = 'none'; }

rateGoodBtn.addEventListener('click', () => { rateGoodBtn.classList.add('selected'); rateGoodBtn.disabled = rateBadBtn.disabled = true; socket.emit('chat_rating', { rating: 'good' }); showToast(t('ratingThanks')); });
rateBadBtn.addEventListener('click', () => { rateBadBtn.classList.add('selected-bad'); rateGoodBtn.disabled = rateBadBtn.disabled = true; socket.emit('chat_rating', { rating: 'bad' }); showToast(t('ratingThanks')); });
postNewChatBtn.addEventListener('click', () => { closePostChatModal(); beginSearchNow(); });
postHomeBtn.addEventListener('click', () => { closePostChatModal(); goHome(); });
postSaveChatBtn.addEventListener('click', downloadChatTranscript);
postTalkAgainBtn.addEventListener('click', () => { postTalkAgainBtn.disabled = true; postTalkAgainBtn.innerHTML = `⏳ <span>${t('talkAgainWaiting')}</span>`; socket.emit('talk_again_request'); });
acceptTalkAgainBtn.addEventListener('click', () => { talkAgainIncomingBox.style.display = 'none'; socket.emit('talk_again_accept'); });
declineTalkAgainBtn.addEventListener('click', () => { talkAgainIncomingBox.style.display = 'none'; socket.emit('talk_again_decline'); });
postChatModal.addEventListener('click', (e) => { if (e.target === postChatModal) closePostChatModal(); });

// ==========================================
// FRIENDS, PROFILE & DM LOGIC
// ==========================================
function editMyNickname() { const next = prompt(t('nickPrompt'), localStorage.getItem('gg_nick') || ''); if (next === null) return; const clean = next.trim().slice(0, 18); if (!clean) return; localStorage.setItem('gg_nick', clean); groupNickInput.value = clean; registerGuest(); renderMessagesTab(); showToast(t('nickUpdated')); }
function editMyNote() { const next = prompt(t('notePrompt'), friendsState.myNote || ''); if (next === null) return; socket.emit('guest_set_note', { guestId, note: next.trim().slice(0, 40) }); showToast(t('noteUpdated')); }
const getAvatarGradient = (id = '') => AVATAR_GRADIENTS[[...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0) % AVATAR_GRADIENTS.length];
const getInitials = (n = 'F') => { const p = String(n || 'F').trim().split(/\s+/).filter(Boolean); return (p.length >= 2 ? p[0][0] + p[1][0] : p[0] || 'F').slice(0, 2).toUpperCase(); };
const renderAvatarContent = (el, avatarEmoji, fallbackName, id = '') => { if (!el) return; el.style.background = avatarEmoji ? 'var(--surface-2)' : getAvatarGradient(id); el.textContent = avatarEmoji || getInitials(fallbackName); };
const formatLastSeen = (lastSeen, shortMode = false) => { if (!lastSeen) return t('offline'); const s = Math.max(0, Math.floor((Date.now() - new Date(lastSeen).getTime()) / 1000)); if (s < 60) return shortMode ? '1m' : (lang === 'bn' ? 'এইমাত্র অ্যাক্টিভ ছিল' : 'Active just now'); const m = Math.floor(s / 60); if (m < 60) return shortMode ? `${m}m` : (lang === 'bn' ? `${m} মি. আগে অ্যাক্টিভ ছিল` : `Active ${m}m ago`); const h = Math.floor(m / 60); if (h < 24) return shortMode ? `${h}h` : (lang === 'bn' ? `${h} ঘণ্টা আগে অ্যাক্টিভ ছিল` : `Active ${h}h ago`); const d = Math.floor(h / 24); return shortMode ? `${d}d` : (lang === 'bn' ? `${d} দিন আগে অ্যাক্টিভ ছিল` : `Active ${d}d ago`); };
const getFriendDisplayName = (f) => friendAliases[f.guestId] || f.nickname || 'Friend';

function syncAddFriendButtonState() { if (!currentPartnerGuestId) { addFriendMenuBtn.style.display = 'none'; return; } const already = (friendsState.friends || []).some((f) => f.guestId === currentPartnerGuestId); addFriendMenuBtn.style.display = 'flex'; addFriendMenuBtn.disabled = already; const span = addFriendMenuBtn.querySelector('span'); if (span) span.textContent = already ? t('alreadyFriends') : t('addFriend'); }
function updateFriendsBadge() { const total = (friendsState.friends || []).filter((f) => (f.unreadCount || 0) > 0).length + (friendsState.incomingRequests || []).length; ['friendsBadgeLanding', 'friendsBadgeChat', 'friendsBadgeGroup'].forEach((id) => { const el = $(id); if (!el) return; el.textContent = total > 9 ? '9+' : total; el.classList.toggle('show', total > 0); }); }
function renameFriendById(fid, e) { if (e) e.stopPropagation(); const f = (friendsState.friends || []).find((x) => x.guestId === fid); const next = prompt(t('renamePrompt'), friendAliases[fid] || (f && f.nickname) || 'Friend'); if (next === null) return; const clean = next.trim().slice(0, 24); if (clean) friendAliases[fid] = clean; else delete friendAliases[fid]; localStorage.setItem(ALIAS_KEY, JSON.stringify(friendAliases)); renderMessagesTab(); updateDmHeader(); showToast(t('friendRenamed')); }

function updateDmHeader() {
  if (!activeFriendId) return;
  const f = (friendsState.friends || []).find((x) => x.guestId === activeFriendId);
  if (!f) return;
  const name = getFriendDisplayName(f);
  $('dmTitle').textContent = name;
  renderAvatarContent($('dmHeaderAvatar'), f.avatar, name, f.guestId);
  const st = $('dmUserStatus');
  st.textContent = f.online ? t('activeNow') : formatLastSeen(f.lastSeen, false);
  st.classList.toggle('online', Boolean(f.online));
  const badge = $('dmStreakBadge');
  if (f.streak > 0) { badge.style.display = 'inline-flex'; badge.textContent = `🔥 ${f.streak}`; badge.classList.toggle('pending', Boolean(f.streakPending)); }
  else badge.style.display = 'none';
}

function renderAvatarModal() { $('avatarGrid').innerHTML = CUTE_AVATARS.map((em) => `<button type="button" class="avatar-opt ${myAvatar === em ? 'active' : ''}" onclick="window.__pickAvatar('${em}')">${em}</button>`).join(''); }
window.__pickAvatar = (em) => { myAvatar = em; localStorage.setItem(AVATAR_KEY, em); socket.emit('guest_set_avatar', { guestId, avatar: em }); renderAvatarModal(); renderMessagesTab(); showToast('Avatar updated!'); };
$('openAvatarBtn').addEventListener('click', () => { renderAvatarModal(); avatarModal.classList.add('open'); });
$('clearAvatarBtn').addEventListener('click', () => window.__pickAvatar(''));
$('closeAvatarBtn').addEventListener('click', () => avatarModal.classList.remove('open'));

function openRecoveryModal() { closeSettings(); $('myRecoveryCodeText').textContent = friendsState.recoveryCode || 'Generating...'; $('restoreCodeInput').value = ''; recoveryModal.classList.add('open'); }
$('openRecoveryBtn').addEventListener('click', openRecoveryModal);
$('drawerRecoveryRow').addEventListener('click', openRecoveryModal);
$('closeRecoveryBtn').addEventListener('click', () => recoveryModal.classList.remove('open'));
$('copyRecoveryCodeBtn').addEventListener('click', async () => { const c = $('myRecoveryCodeText').textContent; if (!c || c === 'Generating...') return; try { await navigator.clipboard.writeText(c); showToast(t('copied')); } catch (_) { showToast(c); } });
$('restoreAccountBtn').addEventListener('click', () => { const code = $('restoreCodeInput').value.trim(); if (!code) return; socket.emit('recover_account', { code }); });

function renderBlockedModal() {
  const list = friendsState.blocked || [];
  $('blockedListWrap').innerHTML = list.length === 0 ? `<p style="text-align:center;margin:10px 0;">${t('noBlocked')}</p>` : list.map((bid) => `<div class="req-row"><span class="req-row-name">${escapeHtml(friendAliases[bid] || bid.slice(0, 10))}</span><button type="button" class="sec-btn" style="padding:5px 12px;font-size:0.78rem;" onclick="window.__unblockUser('${bid}')">${t('unblock')}</button></div>`).join('');
}

function renderMessagesTab() {
  updateFriendsBadge(); syncAddFriendButtonState();
  const friends = friendsState.friends || [], reqs = friendsState.incomingRequests || [], myNick = getMyNick(), myNote = friendsState.myNote || '';
  if (friendsState.recoveryCode) $('myRecoveryCodeText').textContent = friendsState.recoveryCode;
  const selfAv = myAvatar || getInitials(myNick);
  $('activeAvatarsStrip').innerHTML = `<div class="avatar-node" onclick="window.__editMyNote()"><span class="status-note-pill ${myNote ? '' : 'empty'}">${escapeHtml(myNote || 'Note...')}</span><div class="avatar-circle self" style="${myAvatar ? 'background:var(--surface-2);' : ''}">${escapeHtml(selfAv)}<span class="active-dot"></span></div><span class="avatar-label">${t('you')}</span></div>` + friends.slice(0, 12).map((f) => { const name = getFriendDisplayName(f); return `<div class="avatar-node" onclick="window.__openDM('${f.guestId}')">${f.note ? `<span class="status-note-pill">${escapeHtml(f.note)}</span>` : ''}<div class="avatar-circle" style="background:${f.avatar ? 'var(--surface-2)' : getAvatarGradient(f.guestId)};">${escapeHtml(f.avatar || getInitials(name))}${f.online ? '<span class="active-dot"></span>' : ''}</div><span class="avatar-label">${escapeHtml(name)}</span></div>`; }).join('');
  const reqWrap = $('requestsBannerWrap'), reqPanel = $('requestsPanel');
  if (reqs.length > 0) { reqWrap.style.display = 'block'; $('reqCountBadge').textContent = reqs.length > 9 ? '9+' : reqs.length; reqPanel.innerHTML = reqs.map((r) => `<div class="req-row"><span class="req-row-name">${escapeHtml(r.fromNick || 'Stranger')}</span><div style="display:flex;gap:6px;"><button type="button" class="vr-btn accept" onclick="window.__respondFriend('${r.fromId}', true)">${t('accept')}</button><button type="button" class="vr-btn decline" onclick="window.__respondFriend('${r.fromId}', false)">${t('decline')}</button></div></div>`).join(''); }
  else { reqWrap.style.display = 'none'; reqPanel.classList.remove('open'); }
  const q = msgSearchQuery.trim().toLowerCase();
  const filtered = q ? friends.filter((f) => getFriendDisplayName(f).toLowerCase().includes(q) || String(f.lastMessage || '').toLowerCase().includes(q)) : friends;
  $('threadsList').innerHTML = filtered.length === 0 ? `<div class="empty-inbox"><div class="empty-inbox-icon">💬</div><div style="font-size:0.88rem;font-weight:600;">${t('noFriends')}</div></div>` : filtered.map((f) => { const name = getFriendDisplayName(f), isUnread = (f.unreadCount || 0) > 0, shortTime = f.online ? '' : formatLastSeen(f.lastSeen, true), streakHtml = f.streak > 0 ? `<span class="streak-pill ${f.streakPending ? 'pending' : ''}">🔥 ${f.streak}</span>` : ''; return `<div class="thread-row ${isUnread ? 'unread' : ''}" onclick="window.__openDM('${f.guestId}')"><div class="avatar-circle sm" style="background:${f.avatar ? 'var(--surface-2)' : getAvatarGradient(f.guestId)};">${escapeHtml(f.avatar || getInitials(name))}${f.online ? '<span class="active-dot"></span>' : ''}</div><div class="thread-body"><div class="thread-top"><span class="thread-name">${escapeHtml(name)}</span>${streakHtml}</div><div class="thread-sub-row">${isUnread ? `<span class="thread-unread-pill">${f.unreadCount > 9 ? '9+' : f.unreadCount}</span>` : ''}<span class="thread-preview">${escapeHtml(f.lastMessage || (f.online ? t('activeNow') : formatLastSeen(f.lastSeen, false)))}</span></div></div><div class="thread-right">${shortTime ? `<span class="thread-time">${escapeHtml(shortTime)}</span>` : ''}<button type="button" class="thread-edit-btn" title="Rename" onclick="window.__renameFriend('${f.guestId}', event)">✏️</button></div></div>`; }).join('');
  updateDmHeader();
  if (blockedModal.classList.contains('open')) renderBlockedModal();
}

function setDmReply(fromId, text) { activeDmReply = { fromId, text: String(text).slice(0, 100) }; dmReplyWho.textContent = t('replyingTo') + (fromId === guestId ? t('you') : ($('dmTitle').textContent || 'Friend')); dmReplyText.textContent = activeDmReply.text; dmReplyBar.classList.add('open'); $('dmInput').focus(); }
function clearDmReply() { activeDmReply = null; dmReplyBar.classList.remove('open'); }
function closeAllDmReactionBars() { $('dmMessages').querySelectorAll('.reaction-bar').forEach((el) => el.remove()); }
function applyDmReactions(row, reactions = {}) { const wrap = row?.querySelector('.dm-bubble-wrap'); if (!wrap) return; const vals = Object.values(reactions || {}).filter(Boolean); let badge = wrap.querySelector('.reaction-badge'); if (!vals.length) { badge?.remove(); row.classList.remove('has-reaction'); return; } if (!badge) { badge = document.createElement('span'); badge.className = 'reaction-badge'; wrap.appendChild(badge); } badge.textContent = vals.join(''); row.classList.add('has-reaction'); }

function openDmReactionBar(row, msg) {
  if (msg.unsent || row.dataset.unsent === '1') return;
  const already = row.querySelector('.reaction-bar'); closeAllDmReactionBars(); if (already) return;
  const bar = document.createElement('div'); bar.className = 'reaction-bar';
  REACTION_EMOJIS.forEach((em) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'react-opt'; b.textContent = em; b.addEventListener('click', (e) => { e.stopPropagation(); socket.emit('dm_react', { guestId, friendId: activeFriendId, msgId: msg.id, emoji: em }); closeAllDmReactionBars(); }); bar.appendChild(b); });
  const rep = document.createElement('button'); rep.type = 'button'; rep.className = 'react-opt'; rep.textContent = '↩️'; rep.addEventListener('click', (e) => { e.stopPropagation(); closeAllDmReactionBars(); setDmReply(msg.fromId, msg.text || 'Media'); }); bar.appendChild(rep);
  if (msg.fromId === guestId && msg.id) { const del = document.createElement('button'); del.type = 'button'; del.className = 'react-opt'; del.textContent = '🗑️'; del.addEventListener('click', (e) => { e.stopPropagation(); closeAllDmReactionBars(); socket.emit('dm_unsend', { guestId, friendId: activeFriendId, msgId: msg.id }); }); bar.appendChild(del); }
  row.appendChild(bar);
}

function appendDmBubble(msg) {
  const box = $('dmMessages');
  if (msg.id && box.querySelector(`.dm-msg-row[data-dm-id="${msg.id}"]`)) return;
  const isMine = msg.fromId === guestId;
  const row = document.createElement('div'); row.className = 'dm-msg-row ' + (isMine ? 'mine' : 'theirs');
  if (msg.id) row.dataset.dmId = msg.id;
  if (msg.unsent) row.dataset.unsent = '1';
  const wrap = document.createElement('div'); wrap.className = 'dm-bubble-wrap';
  const bubble = document.createElement('div'); bubble.className = 'dm-bubble';
  if (msg.unsent) { bubble.classList.add('unsent'); bubble.textContent = t('unsentText'); }
  else {
    if (msg.replyTo?.text) { const q = document.createElement('div'); q.className = 'quoted-reply'; q.innerHTML = `<span class="quoted-reply-who">${escapeHtml(msg.replyTo.fromId === guestId ? t('you') : ($('dmTitle').textContent || 'Friend'))}</span><span class="quoted-reply-txt"></span>`; q.querySelector('.quoted-reply-txt').textContent = msg.replyTo.text; bubble.appendChild(q); }
    if (msg.type === 'photo' && msg.media) {
      bubble.classList.add('dm-photo-bubble');
      const bw = document.createElement('div'); bw.className = 'photo-blur-wrap' + (!isMine ? ' blurred' : '');
      const img = document.createElement('img'); img.className = 'chat-photo-img'; img.src = msg.media; img.alt = 'Photo';
      const badge = document.createElement('div'); badge.className = 'blur-overlay-badge'; badge.textContent = t('tapToReveal');
      bw.append(img, badge);
      bw.addEventListener('click', (e) => { e.stopPropagation(); if (bw.classList.contains('blurred')) { bw.classList.remove('blurred'); return; } openPhotoViewer(msg.media, false); });
      bubble.appendChild(bw);
    } else if (msg.type === 'voice' && msg.media) {
      bubble.classList.add('dm-voice-bubble');
      const meta = document.createElement('div'); meta.className = 'voice-meta'; meta.textContent = `🎤 ${t('voiceLabel')}${msg.duration ? ` · ${msg.duration}s` : ''}`;
      const audio = document.createElement('audio'); audio.controls = true; audio.preload = 'metadata'; audio.src = msg.media; audio.addEventListener('click', (e) => e.stopPropagation());
      bubble.append(meta, audio);
    } else { const sp = document.createElement('span'); sp.textContent = msg.text; bubble.appendChild(sp); }
    bubble.addEventListener('click', (e) => { e.stopPropagation(); openDmReactionBar(row, msg); });
    attachSwipeToReply(row, () => setDmReply(msg.fromId, msg.text || 'Media'));
  }
  wrap.appendChild(bubble); row.appendChild(wrap);
  if (msg.reactions && !msg.unsent) applyDmReactions(row, msg.reactions);
  box.appendChild(row); scrollToBottom(box, true);
}

function stopDmRecording(cancel = false) { clearInterval(dmRecordTimer); dmRecordTimer = null; if (dmRecorder && dmRecorder.state !== 'inactive') { if (cancel) dmAudioChunks = []; try { dmRecorder.stop(); } catch (_) {} } if (dmStream) { dmStream.getTracks().forEach((tr) => tr.stop()); dmStream = null; } dmIsRecording = false; dmVoiceBtn.classList.remove('recording'); dmVoiceBtn.textContent = '🎤'; }
async function startDmRecording() {
  if (!navigator.mediaDevices?.getUserMedia || !activeFriendId) return showToast(t('micDenied'));
  try {
    dmStream = await navigator.mediaDevices.getUserMedia({ audio: true }); dmAudioChunks = [];
    const mime = MediaRecorder.isTypeSupported?.('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : (MediaRecorder.isTypeSupported?.('audio/webm') ? 'audio/webm' : '');
    dmRecorder = new MediaRecorder(dmStream, mime ? { mimeType: mime, audioBitsPerSecond: 24000 } : {});
    dmRecorder.ondataavailable = (e) => { if (e.data?.size) dmAudioChunks.push(e.data); };
    dmRecorder.onstop = () => { const dur = Math.max(1, Math.round((Date.now() - dmRecordStart) / 1000)); if (!dmAudioChunks.length || !activeFriendId) return; const blob = new Blob(dmAudioChunks, { type: dmRecorder.mimeType || 'audio/webm' }); dmAudioChunks = []; const fr = new FileReader(); fr.onloadend = () => { if (typeof fr.result === 'string' && activeFriendId) { socket.emit('dm_send', { fromId: guestId, toId: activeFriendId, type: 'voice', media: fr.result, duration: dur, replyTo: activeDmReply }); clearDmReply(); } }; fr.readAsDataURL(blob); };
    dmRecorder.start(); dmIsRecording = true; dmRecordStart = Date.now(); dmVoiceBtn.classList.add('recording'); dmVoiceBtn.textContent = '⏹ 0s';
    dmRecordTimer = setInterval(() => { const s = Math.floor((Date.now() - dmRecordStart) / 1000); dmVoiceBtn.textContent = `⏹ ${s}s`; if (s >= MAX_VOICE_SECONDS) stopDmRecording(false); }, 500);
  } catch (_) { showToast(t('micDenied')); stopDmRecording(true); }
}

function openMessagesTab() { moreDropdown.classList.remove('open'); funDropdown.classList.remove('open'); emojiPicker.classList.remove('open'); closeSettings(); confessionView.classList.remove('open'); messagesView.classList.add('open'); messagesListView.classList.remove('hidden'); dmThreadView.classList.remove('open'); activeFriendId = null; clearDmReply(); stopDmRecording(true); setDmTyping(false); registerGuest(); renderMessagesTab(); }
function closeMessagesTab() { if (activeFriendId) socket.emit('dm_typing', { fromId: guestId, toId: activeFriendId, isTyping: false }); messagesView.classList.remove('open'); dmThreadView.classList.remove('open'); messagesListView.classList.remove('hidden'); activeFriendId = null; clearDmReply(); stopDmRecording(true); setDmTyping(false); }
function setDmTyping(isTyping) { const el = $('dmTypingIndicator'); if (el) el.innerHTML = isTyping ? `<span>${t('dmTyping')}</span><span class="typing-dots"><span></span><span></span><span></span></span>` : ''; }
function updateDmSeenLabel(isSeen) { const box = $('dmMessages'); box.querySelectorAll('.dm-seen-label').forEach((el) => el.remove()); const last = box.lastElementChild; if (!last || !last.classList.contains('mine')) return; const lbl = document.createElement('div'); lbl.className = 'dm-seen-label' + (isSeen ? ' seen' : ''); lbl.textContent = isSeen ? t('seen') : t('sent'); box.appendChild(lbl); scrollToBottom(box, true); }

window.__editMyNote = editMyNote;
window.__unblockUser = (targetId) => socket.emit('unblock_user', { guestId, targetId });
window.__renameFriend = (fid, e) => renameFriendById(fid, e);
window.__respondFriend = (fromId, accept) => socket.emit('friend_request_respond', { guestId, fromId, accept });
window.__openDM = (friendId) => { activeFriendId = friendId; const f = (friendsState.friends || []).find((x) => x.guestId === friendId); if (f) f.unreadCount = 0; messagesListView.classList.add('hidden'); dmThreadView.classList.add('open'); $('dmMessages').innerHTML = ''; clearDmReply(); setDmTyping(false); updateDmHeader(); updateFriendsBadge(); socket.emit('dm_history', { guestId, friendId }); socket.emit('dm_mark_seen', { guestId, friendId }); setTimeout(() => $('dmInput').focus(), 60); };

$('openFriendsLanding').addEventListener('click', openMessagesTab); $('openFriendsChat').addEventListener('click', openMessagesTab); $('openFriendsGroup').addEventListener('click', openMessagesTab);
$('closeMessagesBtn').addEventListener('click', closeMessagesTab); $('editMyNickBtn').addEventListener('click', editMyNickname);
$('openBlockedBtn').addEventListener('click', () => { renderBlockedModal(); blockedModal.classList.add('open'); });
$('closeBlockedBtn').addEventListener('click', () => blockedModal.classList.remove('open'));
$('toggleMsgSearchBtn').addEventListener('click', () => { const w = $('msgSearchWrap'); w.classList.toggle('open'); if (w.classList.contains('open')) $('msgSearchInput').focus(); else { $('msgSearchInput').value = ''; msgSearchQuery = ''; renderMessagesTab(); } });
$('msgSearchInput').addEventListener('input', (e) => { msgSearchQuery = e.target.value; renderMessagesTab(); });
$('requestsBannerBtn').addEventListener('click', () => $('requestsPanel').classList.toggle('open'));

$('dmBackBtn').addEventListener('click', () => { if (activeFriendId) socket.emit('dm_typing', { fromId: guestId, toId: activeFriendId, isTyping: false }); activeFriendId = null; clearDmReply(); stopDmRecording(true); setDmTyping(false); dmThreadView.classList.remove('open'); messagesListView.classList.remove('hidden'); renderMessagesTab(); });
$('dmRenameBtn').addEventListener('click', () => { if (activeFriendId) renameFriendById(activeFriendId); });
$('blockFriendBtn').addEventListener('click', () => { if (!activeFriendId || !confirm(t('blockConfirm'))) return; socket.emit('block_user', { guestId, targetId: activeFriendId }); activeFriendId = null; clearDmReply(); stopDmRecording(true); setDmTyping(false); dmThreadView.classList.remove('open'); messagesListView.classList.remove('hidden'); });
$('unfriendBtn').addEventListener('click', () => { if (!activeFriendId) return; socket.emit('unfriend', { guestId, friendId: activeFriendId }); activeFriendId = null; clearDmReply(); stopDmRecording(true); setDmTyping(false); dmThreadView.classList.remove('open'); messagesListView.classList.remove('hidden'); });
$('cancelDmReplyBtn').addEventListener('click', clearDmReply);
dmPhotoBtn.addEventListener('click', () => { if (activeFriendId) { dmPhotoInput.value = ''; dmPhotoInput.click(); } });
dmPhotoInput.addEventListener('change', async () => { const f = dmPhotoInput.files?.[0]; if (!f || !activeFriendId) return; try { const img = await compressImageFile(f); socket.emit('dm_send', { fromId: guestId, toId: activeFriendId, type: 'photo', media: img, replyTo: activeDmReply }); clearDmReply(); } catch (_) { showToast(t('photoError')); } });
dmVoiceBtn.addEventListener('click', () => { if (!activeFriendId) return; if (!dmIsRecording) startDmRecording(); else stopDmRecording(false); });
$('dmForm').addEventListener('submit', (e) => { e.preventDefault(); const text = $('dmInput').value.trim(); if (!text || !activeFriendId) return; clearTimeout(dmTypingTimeout); socket.emit('dm_typing', { fromId: guestId, toId: activeFriendId, isTyping: false }); socket.emit('dm_send', { fromId: guestId, toId: activeFriendId, type: 'text', text, replyTo: activeDmReply }); clearDmReply(); $('dmInput').value = ''; });
$('dmInput').addEventListener('input', () => { if (!activeFriendId) return; socket.emit('dm_typing', { fromId: guestId, toId: activeFriendId, isTyping: true }); clearTimeout(dmTypingTimeout); dmTypingTimeout = setTimeout(() => { if (activeFriendId) socket.emit('dm_typing', { fromId: guestId, toId: activeFriendId, isTyping: false }); }, 1200); });
addFriendMenuBtn.addEventListener('click', () => { moreDropdown.classList.remove('open'); if (!currentPartnerGuestId || addFriendMenuBtn.disabled) return; socket.emit('friend_request_send', { fromId: guestId, fromNick: getMyNick(), toId: currentPartnerGuestId }); });
POPULAR_EMOJIS.forEach((em) => { const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'emoji-item'; btn.textContent = em; btn.addEventListener('click', (e) => { e.stopPropagation(); if (!msgInput.disabled) { msgInput.value += em; msgInput.focus(); } }); emojiPicker.appendChild(btn); });

// ==========================================
// CONFESSION WALL UI
// ==========================================
function renderConfessionFeed() {
  const feed = $('confFeed');
  if (!confessionsList.length) {
    feed.innerHTML = `<div class="empty-inbox"><div class="empty-inbox-icon">📝</div><div style="font-size:0.88rem;font-weight:600;">${t('noConfessions')}</div></div>`;
    return;
  }
  feed.innerHTML = confessionsList.map((c) => {
    const isOpen = openCommentIds.has(c.id), r = c.counts || {};
    const timeStr = c.createdAt ? new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
    const commentsHtml = (c.comments || []).map((cm) => `<div class="conf-comment-item">${escapeHtml(cm.text)}</div>`).join('');
    return `<div class="conf-card" data-cid="${c.id}">
      <div class="conf-card-head"><span class="conf-badge">#${escapeHtml(c.tag || 'Story')}</span><span class="conf-time">${escapeHtml(timeStr)}</span></div>
      <div class="conf-text">${escapeHtml(c.text)}</div>
      <div class="conf-actions">
        <button type="button" class="conf-react-btn ${c.myReaction === 'heart' ? 'active' : ''}" onclick="window.__confReact('${c.id}','heart')">❤️ ${r.heart || 0}</button>
        <button type="button" class="conf-react-btn ${c.myReaction === 'laugh' ? 'active' : ''}" onclick="window.__confReact('${c.id}','laugh')">😂 ${r.laugh || 0}</button>
        <button type="button" class="conf-react-btn ${c.myReaction === 'hug' ? 'active' : ''}" onclick="window.__confReact('${c.id}','hug')">🤗 ${r.hug || 0}</button>
        <button type="button" class="conf-react-btn ${c.myReaction === 'shock' ? 'active' : ''}" onclick="window.__confReact('${c.id}','shock')">😮 ${r.shock || 0}</button>
        <button type="button" class="conf-react-btn" onclick="window.__confToggleComments('${c.id}')">💬 ${(c.comments || []).length}</button>
      </div>
      <div class="conf-comments-box ${isOpen ? 'open' : ''}" id="cbox-${c.id}">
        ${commentsHtml}
        <form class="conf-comment-form" onsubmit="window.__confComment(event,'${c.id}')">
          <input type="text" maxlength="220" placeholder="${t('writeComment')}" required />
          <button type="submit" class="sec-btn" style="padding:5px 12px;font-size:0.78rem;">${t('sendBtnText')}</button>
        </form>
      </div>
    </div>`;
  }).join('');
}
window.__confReact = (confessionId, type) => socket.emit('confession_react', { guestId, confessionId, type });
window.__confToggleComments = (id) => { if (openCommentIds.has(id)) openCommentIds.delete(id); else openCommentIds.add(id); renderConfessionFeed(); };
window.__confComment = (e, confessionId) => { e.preventDefault(); const inp = e.target.querySelector('input'); const text = inp?.value.trim(); if (!text) return; openCommentIds.add(confessionId); socket.emit('confession_comment', { confessionId, text }); inp.value = ''; };

$('openConfessionBtn').addEventListener('click', () => requireAge(() => { confessionView.classList.add('open'); socket.emit('confessions_load', { guestId }); }));
$('closeConfessionBtn').addEventListener('click', () => confessionView.classList.remove('open'));
$('refreshConfessionBtn').addEventListener('click', () => socket.emit('confessions_load', { guestId }));
document.querySelectorAll('.conf-tag-btn').forEach((b) => b.addEventListener('click', () => { selectedConfTag = b.dataset.ctag; document.querySelectorAll('.conf-tag-btn').forEach((x) => x.classList.toggle('active', x === b)); }));
$('postConfessionBtn').addEventListener('click', () => { const text = $('confTextInput').value.trim(); if (!text) return; socket.emit('confession_create', { guestId, text, tag: selectedConfTag }); $('confTextInput').value = ''; });

// ==========================================
// REPLY & REAL-TIME MESSAGE EDITING
// ==========================================
const setReply = (owner, text) => { clearEditMode(); activeReply = { owner, text: String(text).slice(0, 120) }; replyBarWho.textContent = t('replyingTo') + (owner === 'you' ? t('you') : t('stranger')); replyBarText.textContent = activeReply.text; replyBar.classList.add('open'); msgInput.focus(); };
const clearReply = () => { activeReply = null; replyBar.classList.remove('open'); };
const startEditMessage = (id, currentText) => { clearReply(); editingMsg = { id, text: currentText }; editBarText.textContent = currentText; editBar.classList.add('open'); msgInput.value = currentText; msgInput.focus(); };
const clearEditMode = () => { if (editingMsg) { editingMsg = null; editBar.classList.remove('open'); msgInput.value = ''; } else editBar.classList.remove('open'); };
const setGroupReply = (nickname, text) => { activeGroupReply = { nickname, text: String(text).slice(0, 100) }; groupReplyWho.textContent = t('replyingTo') + nickname; groupReplyText.textContent = activeGroupReply.text; groupReplyBar.classList.add('open'); groupMsgInput.focus(); };
const clearGroupReply = () => { activeGroupReply = null; groupReplyBar.classList.remove('open'); };
const setCustomTodMode = (mode) => { customTodMode = mode; pickTruthBtn.classList.toggle('active', mode === 'truth'); pickDareBtn.classList.toggle('active', mode === 'dare'); };
const closeCustomTodModal = () => { customTodModal.classList.remove('open'); customTodInput.value = ''; };
const submitCustomTod = () => { const text = customTodInput.value.trim(); if (!text || chatState !== 'connected') return; socket.emit('trigger_tod', { mode: customTodMode, customText: text, lang }); closeCustomTodModal(); };

const updateVoiceBtnUI = () => { voiceBtn.classList.remove('allowed', 'recording'); if (isRecording) voiceBtn.classList.add('recording'); else { voiceBtn.textContent = '🎤'; if (voiceAllowed) voiceBtn.classList.add('allowed'); } };
const stopRecording = (cancel = false) => { clearInterval(recordTimerInterval); recordTimerInterval = null; cancelRecordingFlag = cancel; if (mediaRecorder && mediaRecorder.state !== 'inactive') { try { mediaRecorder.stop(); } catch (_) {} } if (mediaStream) { mediaStream.getTracks().forEach((tr) => tr.stop()); mediaStream = null; } isRecording = false; updateVoiceBtnUI(); };
const resetVoiceState = () => { stopRecording(true); voiceAllowed = false; voiceRequestPending = false; voiceRequestBanner.classList.remove('open'); updateVoiceBtnUI(); };
const updatePhotoBtnUI = () => photoBtn.classList.toggle('allowed', photoAllowed);
const closePhotoPreview = () => { photoPreviewModal.classList.remove('open'); photoPreviewImg.src = ''; pendingCompressedPhoto = ''; photoInput.value = ''; viewOnceCheckbox.checked = false; };
const closePhotoViewer = () => { photoViewerModal.classList.remove('open'); photoViewerImg.src = ''; photoViewerNote.style.display = 'none'; };
const openPhotoViewer = (src, isViewOnce = false) => { photoViewerImg.src = src; photoViewerNote.textContent = isViewOnce ? t('viewOnceViewerNote') : ''; photoViewerNote.style.display = isViewOnce ? 'block' : 'none'; photoViewerModal.classList.add('open'); };
const resetPhotoState = () => { photoAllowed = false; photoRequestPending = false; photoRequestBanner.classList.remove('open'); closePhotoPreview(); closePhotoViewer(); updatePhotoBtnUI(); };
const resetGameState = () => { tttRequestBanner.classList.remove('open'); tttModal.classList.remove('open'); closeCustomTodModal(); tttGameOver = false; };

const compressImageFile = (file) => new Promise((resolve, reject) => { const r = new FileReader(); r.onerror = reject; r.onload = (ev) => { const img = new Image(); img.onerror = reject; img.onload = () => { const MAX = 1080; let { width, height } = img; if (width > MAX || height > MAX) { if (width > height) { height = Math.round((height * MAX) / width); width = MAX; } else { width = Math.round((width * MAX) / height); height = MAX; } } const c = document.createElement('canvas'); c.width = width; c.height = height; c.getContext('2d').drawImage(img, 0, 0, width, height); resolve(c.toDataURL('image/jpeg', 0.72)); }; img.src = ev.target.result; }; r.readAsDataURL(file); });

async function startVoiceRecording() {
  if (!navigator.mediaDevices?.getUserMedia) return showToast(t('micDenied'));
  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true }); audioChunks = []; cancelRecordingFlag = false;
    const mime = MediaRecorder.isTypeSupported?.('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : (MediaRecorder.isTypeSupported?.('audio/webm') ? 'audio/webm' : '');
    mediaRecorder = new MediaRecorder(mediaStream, mime ? { mimeType: mime, audioBitsPerSecond: 24000 } : {});
    mediaRecorder.ondataavailable = (e) => { if (e.data?.size) audioChunks.push(e.data); };
    mediaRecorder.onstop = () => { const duration = Math.max(1, Math.round((Date.now() - recordStartTime) / 1000)); if (cancelRecordingFlag || !audioChunks.length || chatState !== 'connected') { audioChunks = []; return; } const blob = new Blob(audioChunks, { type: mediaRecorder.mimeType || 'audio/webm' }); audioChunks = []; const fr = new FileReader(); fr.onloadend = () => { if (typeof fr.result === 'string' && chatState === 'connected') socket.emit('send_voice', { audio: fr.result, duration }); }; fr.readAsDataURL(blob); };
    mediaRecorder.start(); isRecording = true; recordStartTime = Date.now(); updateVoiceBtnUI(); voiceBtn.textContent = '⏹ 0s';
    recordTimerInterval = setInterval(() => { const s = Math.floor((Date.now() - recordStartTime) / 1000); voiceBtn.textContent = `⏹ ${s}s`; if (s >= MAX_VOICE_SECONDS) stopRecording(false); }, 500);
  } catch (_) { showToast(t('micDenied')); stopRecording(true); }
}

function renderTttBoard(winLine = null, winner = null) {
  tttGrid.innerHTML = '';
  tttBoard.forEach((cell, idx) => { const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'ttt-cell' + (cell === 'X' ? ' x' : cell === 'O' ? ' o' : '') + (winLine?.includes(idx) ? ' win' : ''); btn.textContent = cell; btn.disabled = Boolean(cell) || !tttMyTurn || tttGameOver; btn.addEventListener('click', () => { if (tttMyTurn && !tttGameOver && !tttBoard[idx]) socket.emit('ttt_move', { index: idx }); }); tttGrid.appendChild(btn); });
  tttStatus.textContent = winner === 'DRAW' ? t('drawGame') : winner ? (winner === tttMySymbol ? t('youWon') : t('strangerWon')) : (tttMyTurn ? `${t('yourTurn')} (${tttMySymbol})` : `${t('strangerTurn')} (${tttMySymbol === 'X' ? 'O' : 'X'})`);
  tttRematchBtn.style.display = winner ? 'inline-flex' : 'none';
}

function startUnreadTabAlert() { unreadCount += 1; document.title = `(${unreadCount}) ${t('newMessageTab')} — GolpoGhor`; if (titleFlashTimer) return; let toggle = false; titleFlashTimer = setInterval(() => { toggle = !toggle; document.title = toggle ? BASE_TITLE : `(${unreadCount}) ${t('newMessageTab')} — GolpoGhor`; }, 1000); }
function clearUnreadTabAlert() { unreadCount = 0; if (titleFlashTimer) { clearInterval(titleFlashTimer); titleFlashTimer = null; } document.title = BASE_TITLE; }
function applyTheme(mode) { themeMode = mode; localStorage.setItem('gg_theme', mode); document.documentElement.setAttribute('data-theme', mode === 'auto' ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : mode); document.querySelectorAll('.theme-seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.themeOpt === mode)); }
function applyBubbleColor(color) { bubbleColor = color; localStorage.setItem('gg_bubble', color); document.documentElement.setAttribute('data-bubble', color); document.querySelectorAll('.bubble-swatch').forEach((b) => b.classList.toggle('active', b.dataset.bubbleOpt === color)); }
function applyLanguage() { document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); }); messagesEl.querySelectorAll('.seen-label').forEach((el) => { el.textContent = t('seen'); }); msgInput.placeholder = groupMsgInput.placeholder = t('placeholder'); customTodInput.placeholder = t('customTodPlaceholder'); langVal.textContent = lang === 'en' ? 'English ›' : 'বাংলা ›'; if (chatState === 'connected') setStatus('connected', t('connectedStatus')); else if (chatState === 'searching') setStatus('searching', t('searching')); updateActionButton(); renderMessagesTab(); renderConfessionFeed(); renderCustomGroupsList(); }
function playBeep(freq = 620) { if (!soundsEnabled) return; try { const ctx = new (window.AudioContext || window.webkitAudioContext)(); const osc = ctx.createOscillator(), g = ctx.createGain(); osc.type = 'sine'; osc.frequency.value = freq; g.gain.value = 0.04; osc.connect(g); g.connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + 0.08); } catch (_) {} }
function openSettings() { moreDropdown.classList.remove('open'); funDropdown.classList.remove('open'); emojiPicker.classList.remove('open'); settingsOverlay.classList.add('open'); settingsDrawer.classList.add('open'); }
function closeSettings() { settingsOverlay.classList.remove('open'); settingsDrawer.classList.remove('open'); }

function goHome() {
  clearTimeout(autoConnectTimer); clearUnreadTabAlert(); closePostChatModal(); hideRudePrompt();
  rudeWarningModal.classList.remove('open');
  resetVoiceState(); resetPhotoState(); resetGameState(); clearReply(); clearEditMode(); clearGroupReply();
  if (chatState === 'connected' || chatState === 'searching') socket.emit('stop_chat');
  if (currentGroupKey) { socket.emit('leave_group'); currentGroupKey = null; currentGroupName = ''; }
  currentPartnerGuestId = null; syncAddFriendButtonState(); chatState = 'idle'; hasUnread = false;
  chatView.style.display = groupView.style.display = 'none';
  landingHeader.style.display = landingView.style.display = 'flex';
  moreDropdown.classList.remove('open'); funDropdown.classList.remove('open'); emojiPicker.classList.remove('open');
  closeSettings(); closeMessagesTab(); confessionView.classList.remove('open');
}

const setStatus = (state, text) => { statusDot.className = 'status-dot ' + state; statusText.textContent = text; };
const updateInterestsStatus = () => { interestsStatus.textContent = tags.length ? `${tags.length} active ›` : 'Off ›'; };
const clearSeenLabels = () => messagesEl.querySelectorAll('.seen-label').forEach((el) => el.remove());
const removeIcebreakers = () => messagesEl.querySelector('.icebreakers')?.remove();
const closeAllReactionBars = () => messagesEl.querySelectorAll('.reaction-bar').forEach((el) => el.remove());

function showIcebreakers() { removeIcebreakers(); const wrap = document.createElement('div'); wrap.className = 'icebreakers'; t('icebreakers').forEach((phrase) => { const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'ice-btn'; btn.textContent = phrase; btn.addEventListener('click', () => sendMessageText(phrase)); wrap.appendChild(btn); }); messagesEl.appendChild(wrap); scrollToBottom(messagesEl, true); }
function applyReactionToRow(row, emoji) { const wrap = row?.querySelector('.bubble-wrap'); if (!wrap) return; let badge = wrap.querySelector('.reaction-badge'); if (!emoji) { badge?.remove(); row.classList.remove('has-reaction'); return; } if (!badge) { badge = document.createElement('span'); badge.className = 'reaction-badge'; wrap.appendChild(badge); } badge.textContent = emoji; row.classList.add('has-reaction'); }

function openReactionBar(row, sender, seq, replyPreviewText, msgId = null) {
  if (chatState !== 'connected' || row.dataset.unsent === '1') return;
  const already = row.querySelector('.reaction-bar'); closeAllReactionBars(); if (already) return;
  const bar = document.createElement('div'); bar.className = 'reaction-bar';
  const cur = row.querySelector('.reaction-badge')?.textContent || '';
  REACTION_EMOJIS.forEach((em) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'react-opt'; b.textContent = em;
    b.addEventListener('click', (e) => { e.stopPropagation(); const next = cur === em ? '' : em; applyReactionToRow(row, next); socket.emit('react_message', { owner: sender === 'stranger' ? 'you' : 'stranger', seq, emoji: next }); closeAllReactionBars(); });
    bar.appendChild(b);
  });
  const rep = document.createElement('button'); rep.type = 'button'; rep.className = 'react-opt'; rep.textContent = '↩️';
  rep.addEventListener('click', (e) => { e.stopPropagation(); closeAllReactionBars(); const liveTxt = row.querySelector('.msg-text')?.textContent || replyPreviewText; setReply(sender, liveTxt); });
  bar.appendChild(rep);

  if (sender === 'you' && msgId) {
    const editBtn = document.createElement('button'); editBtn.type = 'button'; editBtn.className = 'react-opt'; editBtn.title = 'Edit'; editBtn.textContent = '✏️';
    editBtn.addEventListener('click', (e) => { e.stopPropagation(); closeAllReactionBars(); const liveTxt = row.querySelector('.msg-text')?.textContent || replyPreviewText; startEditMessage(msgId, liveTxt); });
    bar.appendChild(editBtn);

    const unsendBtn = document.createElement('button'); unsendBtn.type = 'button'; unsendBtn.className = 'react-opt'; unsendBtn.title = 'Unsend'; unsendBtn.textContent = '🗑️';
    unsendBtn.addEventListener('click', (e) => { e.stopPropagation(); closeAllReactionBars(); socket.emit('unsend_message', { id: msgId }); });
    bar.appendChild(unsendBtn);
  }
  row.appendChild(bar);
}

const addSystemMessage = (text, variant = '') => { const d = document.createElement('div'); d.className = variant ? `sys-msg ${variant}` : 'sys-msg'; d.textContent = text; messagesEl.appendChild(d); scrollToBottom(messagesEl, true); };

function addChatMessage(sender, text, replyTo = null, msgId = null, opts = {}) {
  removeIcebreakers();
  const seq = sender === 'you' ? ++myMsgSeq : ++strangerMsgSeq;
  const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  chatTranscript.push({ id: msgId, time: timeStr, sender: sender === 'you' ? t('you') : t('stranger'), text });
  saveChatMenuBtn.style.display = 'flex';
  const row = document.createElement('div'); row.className = `msg-row ${sender}`;
  row.dataset.msgKey = `${sender}-${seq}`;
  if (msgId) row.dataset.msgId = msgId;
  const wrap = document.createElement('div'); wrap.className = 'bubble-wrap';
  const bubble = document.createElement('div'); bubble.className = 'bubble'; bubble.title = timeStr;
  if (replyTo?.text) {
    const q = document.createElement('div'); q.className = 'quoted-reply';
    q.innerHTML = `<span class="quoted-reply-who">${replyTo.owner === 'you' ? t('you') : t('stranger')}</span><span class="quoted-reply-txt"></span>`;
    q.querySelector('.quoted-reply-txt').textContent = replyTo.text;
    bubble.appendChild(q);
  }
  const sp = document.createElement('span'); sp.className = 'msg-text'; sp.textContent = text;
  bubble.appendChild(sp);

  if (sender === 'stranger' && opts.blurred) {
    bubble.classList.add('rude-blurred');
    const hint = document.createElement('span');
    hint.className = 'rude-blur-hint';
    hint.textContent = t('tapToShowRude');
    bubble.appendChild(hint);
  }

  bubble.addEventListener('click', (e) => {
    e.stopPropagation();
    if (row.dataset.unsent === '1') return;
    if (bubble.classList.contains('rude-blurred') && !bubble.classList.contains('revealed')) {
      bubble.classList.add('revealed');
      bubble.querySelector('.rude-blur-hint')?.remove();
      return;
    }
    openReactionBar(row, sender, seq, sp.textContent, msgId);
  });

  wrap.appendChild(bubble);
  row.appendChild(wrap);

  if (sender === 'you' && opts.isRude && msgId) {
    const metaRow = document.createElement('div');
    metaRow.className = 'msg-meta-row';
    const uBtn = document.createElement('button');
    uBtn.type = 'button';
    uBtn.className = 'inline-unsend-btn';
    uBtn.textContent = t('unsendBtn');
    uBtn.addEventListener('click', (e) => { e.stopPropagation(); socket.emit('unsend_message', { id: msgId }); });
    metaRow.appendChild(uBtn);
    row.appendChild(metaRow);
  }

  attachSwipeToReply(row, () => {
    if (chatState === 'connected' && row.dataset.unsent !== '1') {
      setReply(sender, sp.textContent);
    }
  });

  messagesEl.appendChild(row);
  scrollToBottom(messagesEl, sender === 'you');
}

function addVoiceMessage(sender, audioSrc, duration = 0) {
  removeIcebreakers();
  const seq = sender === 'you' ? ++myMsgSeq : ++strangerMsgSeq, timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), label = `🎤 ${t('voiceLabel')}${duration ? ` · ${duration}s` : ''}`;
  chatTranscript.push({ time: timeStr, sender: sender === 'you' ? t('you') : t('stranger'), text: `[${label}]` });
  saveChatMenuBtn.style.display = 'flex';
  const row = document.createElement('div'); row.className = `msg-row ${sender}`; row.dataset.msgKey = `${sender}-${seq}`;
  const wrap = document.createElement('div'); wrap.className = 'bubble-wrap';
  const bubble = document.createElement('div'); bubble.className = 'bubble voice-bubble';
  const meta = document.createElement('div'); meta.className = 'voice-meta'; meta.textContent = label;
  const audioEl = document.createElement('audio'); audioEl.controls = true; audioEl.preload = 'metadata'; audioEl.src = audioSrc; audioEl.addEventListener('click', (e) => e.stopPropagation());
  bubble.append(meta, audioEl);
  bubble.addEventListener('click', (e) => { e.stopPropagation(); openReactionBar(row, sender, seq, label); });
  attachSwipeToReply(row, () => { if (chatState === 'connected') setReply(sender, label); });
  wrap.appendChild(bubble); row.appendChild(wrap); messagesEl.appendChild(row); scrollToBottom(messagesEl, true);
}

function addPhotoMessage(sender, imageSrc, viewOnce = false) {
  removeIcebreakers();
  const seq = sender === 'you' ? ++myMsgSeq : ++strangerMsgSeq, timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  chatTranscript.push({ time: timeStr, sender: sender === 'you' ? t('you') : t('stranger'), text: `[Photo${viewOnce ? ' · View Once' : ''}]` });
  saveChatMenuBtn.style.display = 'flex';
  const row = document.createElement('div'); row.className = `msg-row ${sender}`; row.dataset.msgKey = `${sender}-${seq}`;
  const wrap = document.createElement('div'); wrap.className = 'bubble-wrap';
  const bubble = document.createElement('div'); bubble.className = 'bubble photo-bubble';
  if (viewOnce) {
    let oneTime = imageSrc, opened = false;
    const pill = document.createElement('div'); pill.className = 'view-once-pill';
    pill.innerHTML = `<span class="vo-badge">1</span><span>${sender === 'you' ? t('viewOnceSent') : t('viewOnceTap')}</span>`;
    if (sender === 'stranger') pill.addEventListener('click', (e) => { e.stopPropagation(); if (opened || !oneTime) return; opened = true; const src = oneTime; oneTime = ''; pill.classList.add('opened'); pill.innerHTML = `<span>👁️</span><span>${t('viewOnceOpened')}</span>`; openPhotoViewer(src, true); });
    else pill.addEventListener('click', (e) => { e.stopPropagation(); openReactionBar(row, sender, seq, '📷 Photo'); });
    bubble.appendChild(pill);
  } else {
    const bw = document.createElement('div'); bw.className = 'photo-blur-wrap' + (sender === 'stranger' ? ' blurred' : '');
    const imgEl = document.createElement('img'); imgEl.className = 'chat-photo-img'; imgEl.src = imageSrc; imgEl.alt = 'Photo';
    const badge = document.createElement('div'); badge.className = 'blur-overlay-badge'; badge.textContent = t('tapToReveal');
    bw.append(imgEl, badge);
    bw.addEventListener('click', (e) => { e.stopPropagation(); if (bw.classList.contains('blurred')) { bw.classList.remove('blurred'); return; } openPhotoViewer(imageSrc, false); });
    bubble.appendChild(bw);
    bubble.addEventListener('click', (e) => { e.stopPropagation(); openReactionBar(row, sender, seq, '📷 Photo'); });
  }
  attachSwipeToReply(row, () => { if (chatState === 'connected') setReply(sender, '📷 Photo'); });
  wrap.appendChild(bubble); row.appendChild(wrap); messagesEl.appendChild(row); scrollToBottom(messagesEl, true);
}
function addTodCard(mode, prompt, isCustom = false, by = '') {
  removeIcebreakers();
  const card = document.createElement('div');
  card.className = 'tod-card';
  card.innerHTML = `<span class="tod-badge ${mode}">${mode === 'truth' ? '💙 TRUTH' : '🔥 DARE'}</span><div class="tod-text"></div>`;
  card.querySelector('.tod-text').textContent = prompt;
  if (isCustom) {
    const meta = document.createElement('div');
    meta.className = 'tod-meta';
    meta.textContent = by === 'you' ? t('customByYou') : t('customByStranger');
    card.appendChild(meta);
  }
  messagesEl.appendChild(card);
  scrollToBottom(messagesEl, true);
}

function addGroupMessage(msg) {
  const isMe = msg.senderId === socket.id, row = document.createElement('div');
  row.className = `msg-row ${isMe ? 'you' : 'stranger'}`;
  if (!isMe) {
    const nick = document.createElement('div');
    nick.className = 'group-nick';
    nick.textContent = msg.nickname;
    row.appendChild(nick);
  }
  const wrap = document.createElement('div'); wrap.className = 'bubble-wrap';
  const bubble = document.createElement('div'); bubble.className = 'bubble';
  if (msg.replyTo?.text) {
    const q = document.createElement('div'); q.className = 'quoted-reply';
    q.innerHTML = `<span class="quoted-reply-who"></span><span class="quoted-reply-txt"></span>`;
    q.querySelector('.quoted-reply-who').textContent = msg.replyTo.nickname;
    q.querySelector('.quoted-reply-txt').textContent = msg.replyTo.text;
    bubble.appendChild(q);
  }
  const txt = document.createElement('span'); txt.textContent = msg.text; bubble.appendChild(txt);
  bubble.addEventListener('click', () => setGroupReply(msg.nickname, msg.text));
  attachSwipeToReply(row, () => setGroupReply(msg.nickname, msg.text));
  wrap.appendChild(bubble); row.appendChild(wrap);
  groupMessagesEl.appendChild(row);
  scrollToBottom(groupMessagesEl, isMe);
}

const addGroupSystem = (text, variant = '') => { const d = document.createElement('div'); d.className = variant ? `sys-msg ${variant}` : 'sys-msg'; d.textContent = text; groupMessagesEl.appendChild(d); scrollToBottom(groupMessagesEl, true); };
const setTyping = (isTyping) => { typingIndicator.innerHTML = isTyping ? `<span>${t('typing')}</span><span class="typing-dots"><span></span><span></span><span></span></span>` : ''; };
const updateActionButton = () => { actionBtn.className = ''; actionBtn.textContent = chatState === 'disconnected' ? (actionBtn.classList.add('new-chat'), t('newChat')) : confirmStop ? (actionBtn.classList.add('confirm'), t('really')) : t('stop'); };
const setInputsEnabled = (enabled) => { msgInput.disabled = sendBtn.disabled = emojiBtn.disabled = voiceBtn.disabled = photoBtn.disabled = funMenuBtn.disabled = !enabled; if (!enabled) { emojiPicker.classList.remove('open'); funDropdown.classList.remove('open'); } };
const showSearchRadar = () => { messagesEl.innerHTML = `<div class="search-radar-wrap" id="searchRadar"><div class="radar-rings"><span class="radar-ring"></span><span class="radar-ring"></span><span class="radar-ring"></span><div class="radar-core">GG</div></div><div class="radar-title">${t('searching')}</div><div class="radar-sub">${t('searchingSub')}</div></div>`; };

function downloadChatTranscript() {
  moreDropdown.classList.remove('open'); closeSettings();
  if (!chatTranscript.length) return showToast(t('noChatToSave'));
  const blob = new Blob([`GolpoGhor Chat\nSaved: ${new Date().toLocaleString()}\n\n${chatTranscript.map((m) => `[${m.time}] ${m.sender}: ${m.text}`).join('\n')}\n`], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = `golpoghor-${Date.now()}.txt`; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url); showToast(t('chatSaved'));
}

function beginSearchNow() {
  clearTimeout(autoConnectTimer); clearUnreadTabAlert(); closePostChatModal(); hideRudePrompt();
  rudeWarningModal.classList.remove('open');
  resetVoiceState(); resetPhotoState(); resetGameState(); clearReply(); clearEditMode();
  if (tagInput.value.trim()) { addTag(tagInput.value); tagInput.value = ''; }
  landingHeader.style.display = landingView.style.display = groupView.style.display = 'none';
  chatView.style.display = 'flex';
  setTyping(false); hasUnread = false; chatTranscript = []; saveChatMenuBtn.style.display = 'none';
  currentPartnerGuestId = null; currentChatIsPrivate = false; currentPartnerCountryShown = false;
  syncAddFriendButtonState(); myMsgSeq = strangerMsgSeq = 0; lastPartnerAway = false;
  chatState = 'searching'; confirmStop = false; setInputsEnabled(false); reportBtn.style.display = 'none';
  setStatus('searching', t('searching')); showSearchRadar(); updateActionButton();
  socket.emit('find_stranger', { tags, mood: selectedMood, region: selectedRegion });
}

const sendMessageText = (raw) => {
  const text = raw.trim();
  if (!text || chatState !== 'connected') return;
  if (editingMsg) {
    socket.emit('edit_message', { id: editingMsg.id, text });
    clearEditMode();
    msgInput.focus();
    return;
  }
  socket.emit('send_message', { text, replyTo: activeReply });
  clearReply(); socket.emit('typing', false); emojiPicker.classList.remove('open'); msgInput.focus();
};

function handleActionClick() {
  clearTimeout(autoConnectTimer);
  if (chatState === 'disconnected') return beginSearchNow();
  if (chatState === 'searching') {
    socket.emit('stop_chat'); $('searchRadar')?.remove();
    resetVoiceState(); resetPhotoState(); resetGameState(); clearReply(); clearEditMode(); hideRudePrompt();
    chatState = 'disconnected'; confirmStop = false; hasUnread = false;
    setStatus('disconnected', t('youDisconnected')); addSystemMessage(t('youDisconnected'), 'pill'); updateActionButton();
    return;
  }
  if (!confirmStop) { confirmStop = true; updateActionButton(); }
  else {
    socket.emit('stop_chat');
    resetVoiceState(); resetPhotoState(); resetGameState(); clearReply(); clearEditMode(); hideRudePrompt();
    chatState = 'disconnected'; confirmStop = false; hasUnread = false; setInputsEnabled(false);
    reportBtn.style.display = 'none'; currentPartnerGuestId = null; syncAddFriendButtonState();
    setTyping(false); closeAllReactionBars(); removeIcebreakers();
    setStatus('disconnected', t('youDisconnected')); addSystemMessage(t('youDisconnected'), 'pill');
    updateActionButton();
    openPostChatModal('you');
  }
}

const syncQuickTagStates = () => { document.querySelectorAll('.quick-tag').forEach((b) => b.classList.toggle('active', tags.some((x) => x.toLowerCase() === b.dataset.tag.toLowerCase()))); updateInterestsStatus(); };
function renderTags() { tagContainer.querySelectorAll('.tag-chip').forEach((el) => el.remove()); tags.forEach((tag) => { const chip = document.createElement('span'); chip.className = 'tag-chip'; chip.textContent = tag; const rm = document.createElement('button'); rm.textContent = '×'; rm.onclick = () => { tags = tags.filter((x) => x !== tag); renderTags(); }; chip.appendChild(rm); tagContainer.insertBefore(chip, tagInput); }); syncQuickTagStates(); }
function addTag(val) { const clean = val.trim().slice(0, 20); if (!clean) return; const ex = tags.find((x) => x.toLowerCase() === clean.toLowerCase()); if (ex) { tags = tags.filter((x) => x !== ex); return renderTags(); } if (tags.length >= 5) return; tags.push(clean); renderTags(); tagInput.value = ''; }
tagInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(tagInput.value); } });
document.querySelectorAll('.quick-tag').forEach((b) => b.addEventListener('click', () => addTag(b.dataset.tag)));

document.querySelectorAll('.mood-pill').forEach((pill) => pill.addEventListener('click', () => {
  const m = pill.dataset.mood;
  selectedMood = selectedMood === m ? '' : m;
  document.querySelectorAll('.mood-pill').forEach((x) => x.classList.toggle('active', x.dataset.mood === selectedMood));
}));

startBtn.addEventListener('click', () => requireAge(beginSearchNow)); actionBtn.addEventListener('click', handleActionClick);
sendBtn.addEventListener('click', () => { const v = msgInput.value; msgInput.value = ''; sendMessageText(v); });
$('cancelReplyBtn').addEventListener('click', clearReply); $('cancelEditBtn').addEventListener('click', clearEditMode); $('cancelGroupReplyBtn').addEventListener('click', clearGroupReply);
[$('chatHomeBtn'), $('landingHomeBtn'), $('menuHomeBtn'), $('editInterestsRow'), $('groupHomeBtn'), leaveGroupBtn].forEach((el) => el.addEventListener('click', goHome));
saveChatMenuBtn.addEventListener('click', downloadChatTranscript);
$('drawerSaveChatRow').addEventListener('click', downloadChatTranscript);

$('openPrivateBtn').addEventListener('click', () => requireAge(() => { $('privateCreateBox').style.display = 'block'; $('privateWaitingBox').style.display = 'none'; $('joinCodeInput').value = ''; privateModal.classList.add('open'); }));
$('closePrivateBtn').addEventListener('click', () => { socket.emit('stop_chat'); privateModal.classList.remove('open'); });
$('createPrivateBtn').addEventListener('click', () => socket.emit('create_private_room'));
$('copyPrivateCodeBtn').addEventListener('click', async () => { const c = $('privateCodeText').textContent; try { await navigator.clipboard.writeText(c); showToast(t('copied')); } catch (_) { showToast(c); } });
$('copyPrivateLinkBtn').addEventListener('click', async () => { const c = $('privateCodeText').textContent; const link = `${window.location.origin}/?room=${encodeURIComponent(c)}`; try { await navigator.clipboard.writeText(link); showToast(t('copied')); } catch (_) { showToast(link); } });
$('joinPrivateBtn').addEventListener('click', () => { const c = $('joinCodeInput').value.trim().toUpperCase(); if (c.length >= 4) socket.emit('join_private_room', { code: c }); });

function renderCustomGroupsList() {
  const wrap = $('customGroupsWrap');
  if (!customGroupsList.length) { wrap.innerHTML = ''; return; }
  wrap.innerHTML = customGroupsList.map((g) => `<button type="button" class="group-item-btn" data-cgroup="${escapeHtml(g.key)}"><span class="group-item-name">✨ ${escapeHtml(g.name)}</span><span class="group-count-pill">${g.count || 0}</span></button>`).join('');
  wrap.querySelectorAll('.group-item-btn').forEach((btn) => btn.addEventListener('click', () => { const nick = groupNickInput.value.trim(); if (nick) localStorage.setItem('gg_nick', nick); groupsModal.classList.remove('open'); socket.emit('join_group', { roomKey: btn.dataset.cgroup, nickname: nick }); registerGuest(); }));
}

$('openGroupsBtn').addEventListener('click', () => requireAge(() => { renderCustomGroupsList(); groupsModal.classList.add('open'); }));
$('closeGroupsBtn').addEventListener('click', () => groupsModal.classList.remove('open'));
$('createCustomGroupBtn').addEventListener('click', () => { const name = customGroupNameInput.value.trim(); if (!name) return; const nick = groupNickInput.value.trim(); if (nick) localStorage.setItem('gg_nick', nick); groupsModal.classList.remove('open'); customGroupNameInput.value = ''; socket.emit('create_custom_group', { name, nickname: nick }); registerGuest(); });
document.querySelectorAll('.group-item-btn[data-group]').forEach((btn) => btn.addEventListener('click', () => { const nick = groupNickInput.value.trim(); if (nick) localStorage.setItem('gg_nick', nick); groupsModal.classList.remove('open'); socket.emit('join_group', { roomKey: btn.dataset.group, nickname: nick }); registerGuest(); }));

const sendGroupMessage = () => { const text = groupMsgInput.value.trim(); if (!text || !currentGroupKey) return; socket.emit('send_group_message', { text, replyTo: activeGroupReply }); clearGroupReply(); groupMsgInput.value = ''; groupMsgInput.focus(); };
groupSendBtn.addEventListener('click', sendGroupMessage); groupMsgInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); sendGroupMessage(); } });

funMenuBtn.addEventListener('click', (e) => { e.stopPropagation(); if (!funMenuBtn.disabled) { moreDropdown.classList.remove('open'); funDropdown.classList.toggle('open'); } });
$('todTruthBtn').addEventListener('click', () => { funDropdown.classList.remove('open'); socket.emit('trigger_tod', { mode: 'truth', lang }); });
$('todDareBtn').addEventListener('click', () => { funDropdown.classList.remove('open'); socket.emit('trigger_tod', { mode: 'dare', lang }); });
$('todRandomBtn').addEventListener('click', () => { funDropdown.classList.remove('open'); socket.emit('trigger_tod', { mode: 'random', lang }); });
$('todCustomBtn').addEventListener('click', () => { funDropdown.classList.remove('open'); setCustomTodMode('truth'); customTodInput.value = ''; customTodModal.classList.add('open'); setTimeout(() => customTodInput.focus(), 60); });
pickTruthBtn.addEventListener('click', () => setCustomTodMode('truth')); pickDareBtn.addEventListener('click', () => setCustomTodMode('dare'));
$('cancelCustomTodBtn').addEventListener('click', closeCustomTodModal); $('sendCustomTodBtn').addEventListener('click', submitCustomTod);
customTodInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitCustomTod(); } });
customTodModal.addEventListener('click', (e) => { if (e.target === customTodModal) closeCustomTodModal(); });

$('tttInviteBtn').addEventListener('click', () => { funDropdown.classList.remove('open'); socket.emit('ttt_invite'); addSystemMessage(t('tttInviteSent'), 'pill'); });
$('acceptTttBtn').addEventListener('click', () => { tttRequestBanner.classList.remove('open'); socket.emit('ttt_accept'); });
$('declineTttBtn').addEventListener('click', () => { tttRequestBanner.classList.remove('open'); socket.emit('ttt_decline'); });
tttRematchBtn.addEventListener('click', () => socket.emit('ttt_rematch')); $('tttCloseBtn').addEventListener('click', () => { tttModal.classList.remove('open'); socket.emit('ttt_close'); });

voiceBtn.addEventListener('click', () => { if (chatState !== 'connected' || voiceBtn.disabled) return; if (!voiceAllowed) { if (voiceRequestPending) return showToast(t('voiceReqAlready')); voiceRequestPending = true; socket.emit('voice_request'); return addSystemMessage(t('voiceReqSent'), 'pill'); } if (!isRecording) startVoiceRecording(); else stopRecording(false); });
$('acceptVoiceBtn').addEventListener('click', () => { voiceRequestBanner.classList.remove('open'); socket.emit('voice_accept'); }); $('declineVoiceBtn').addEventListener('click', () => { voiceRequestBanner.classList.remove('open'); socket.emit('voice_decline'); });

photoBtn.addEventListener('click', () => { if (chatState !== 'connected' || photoBtn.disabled) return; if (!photoAllowed) { if (photoRequestPending) return showToast(t('photoReqAlready')); photoRequestPending = true; socket.emit('photo_request'); return addSystemMessage(t('photoReqSent'), 'pill'); } photoInput.value = ''; photoInput.click(); });
$('acceptPhotoBtn').addEventListener('click', () => { photoRequestBanner.classList.remove('open'); socket.emit('photo_accept'); }); $('declinePhotoBtn').addEventListener('click', () => { photoRequestBanner.classList.remove('open'); socket.emit('photo_decline'); });
photoInput.addEventListener('change', async () => { const f = photoInput.files?.[0]; if (!f) return; try { pendingCompressedPhoto = await compressImageFile(f); photoPreviewImg.src = pendingCompressedPhoto; viewOnceCheckbox.checked = false; photoPreviewModal.classList.add('open'); } catch (_) { showToast(t('photoError')); } });
$('cancelPhotoSendBtn').addEventListener('click', closePhotoPreview); $('confirmPhotoSendBtn').addEventListener('click', () => { if (pendingCompressedPhoto && chatState === 'connected') socket.emit('send_photo', { image: pendingCompressedPhoto, viewOnce: viewOnceCheckbox.checked }); closePhotoPreview(); });
$('closePhotoViewerBtn').addEventListener('click', closePhotoViewer); photoViewerModal.addEventListener('click', (e) => { if (e.target === photoViewerModal) closePhotoViewer(); });

emojiBtn.addEventListener('click', (e) => { e.stopPropagation(); if (!emojiBtn.disabled) emojiPicker.classList.toggle('open'); });
[$('openSettingsLanding'), $('openSettingsChat'), $('openSettingsGroup')].forEach((b) => b.addEventListener('click', openSettings));
$('closeSettingsBtn').addEventListener('click', closeSettings); settingsOverlay.addEventListener('click', closeSettings);
document.querySelectorAll('.theme-seg-btn').forEach((b) => b.addEventListener('click', () => applyTheme(b.dataset.themeOpt)));
document.querySelectorAll('.bubble-swatch').forEach((b) => b.addEventListener('click', () => applyBubbleColor(b.dataset.bubbleOpt)));
autoConnectToggle.addEventListener('change', () => { autoConnect = autoConnectToggle.checked; localStorage.setItem('gg_autoconnect', autoConnect ? '1' : '0'); });
soundsToggle.addEventListener('change', () => { soundsEnabled = soundsToggle.checked; localStorage.setItem('gg_sounds', soundsEnabled ? '1' : '0'); });
$('langRow').addEventListener('click', () => { lang = lang === 'en' ? 'bn' : 'en'; localStorage.setItem('gg_lang', lang); applyLanguage(); });

moreMenuBtn.addEventListener('click', (e) => { e.stopPropagation(); funDropdown.classList.remove('open'); moreDropdown.classList.toggle('open'); });
document.addEventListener('click', () => { moreDropdown.classList.remove('open'); funDropdown.classList.remove('open'); emojiPicker.classList.remove('open'); closeAllReactionBars(); closeAllDmReactionBars(); });

async function doShare() { moreDropdown.classList.remove('open'); const url = window.location.origin; if (navigator.share) { try { await navigator.share({ title: 'GolpoGhor', text: 'Talk anonymously on GolpoGhor!', url }); return; } catch (_) {} } try { await navigator.clipboard.writeText(url); showToast(t('copied')); } catch (_) { showToast(url); } }
$('menuShareBtn').addEventListener('click', doShare); $('drawerShareRow').addEventListener('click', () => { closeSettings(); doShare(); }); $('drawerPrivacyRow').addEventListener('click', () => { closeSettings(); privacyModal.classList.add('open'); });
$('openPrivacyBtn').addEventListener('click', () => privacyModal.classList.add('open')); $('closePrivacyBtn').addEventListener('click', () => privacyModal.classList.remove('open'));
$('cancelAgeBtn').addEventListener('click', () => { ageModal.classList.remove('open'); pendingActionAfterAge = null; }); $('confirmAgeBtn').addEventListener('click', () => { localStorage.setItem('ts_age_ok', '1'); ageModal.classList.remove('open'); pendingActionAfterAge?.(); pendingActionAfterAge = null; });

msgInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const v = msgInput.value; msgInput.value = ''; sendMessageText(v); } });
msgInput.addEventListener('input', () => { if (chatState !== 'connected') return; socket.emit('typing', true); clearTimeout(typingTimeout); typingTimeout = setTimeout(() => socket.emit('typing', false), 1200); });
reportBtn.addEventListener('click', () => { moreDropdown.classList.remove('open'); if (chatState !== 'connected') return; socket.emit('report_partner'); resetVoiceState(); resetPhotoState(); resetGameState(); clearReply(); clearEditMode(); hideRudePrompt(); chatState = 'disconnected'; confirmStop = false; hasUnread = false; setInputsEnabled(false); reportBtn.style.display = 'none'; currentPartnerGuestId = null; syncAddFriendButtonState(); setTyping(false); closeAllReactionBars(); removeIcebreakers(); setStatus('disconnected', 'Reported'); addSystemMessage('User reported & chat ended.', 'warn'); updateActionButton(); openPostChatModal('you'); });

const notifySeenIfVisible = () => { if (chatState === 'connected' && hasUnread && !document.hidden) { socket.emit('messages_seen'); hasUnread = false; } };
document.addEventListener('visibilitychange', () => { if (!document.hidden) clearUnreadTabAlert(); if (chatState === 'connected') { socket.emit('user_presence', document.hidden); if (!document.hidden) notifySeenIfVisible(); } });
window.addEventListener('focus', () => { clearUnreadTabAlert(); if (chatState === 'connected') { socket.emit('user_presence', false); notifySeenIfVisible(); } });
setInterval(() => { if (messagesView.classList.contains('open')) renderMessagesTab(); }, 60000);

// ==========================================
// SOCKET LISTENERS
// ==========================================
socket.on('online_count', (c) => { onlineCountTop.textContent = onlineCountChat.textContent = c; });
socket.on('group_counts', (counts = {}) => ['adda', 'cricket', 'anime', 'study'].forEach((k) => { const el = $(`cnt-${k}`); if (el) el.textContent = `${counts[k] || 0}`; }));
socket.on('groups_list', (payload = {}) => {
  if (payload.defaults) ['adda', 'cricket', 'anime', 'study'].forEach((k) => { const el = $(`cnt-${k}`); if (el) el.textContent = `${payload.defaults[k] || 0}`; });
  customGroupsList = Array.isArray(payload.custom) ? payload.custom : [];
  if (groupsModal.classList.contains('open')) renderCustomGroupsList();
});
socket.on('group_error', (msg) => showToast(msg));

socket.on('friends_sync', (data) => {
  friendsState = Object.assign({ friends: [], incomingRequests: [], outgoingRequests: [], myNote: '', myAvatar: '', blocked: [], recoveryCode: '' }, data || {});
  if (friendsState.myAvatar) { myAvatar = friendsState.myAvatar; localStorage.setItem(AVATAR_KEY, myAvatar); }
  renderMessagesTab();
});

socket.on('recover_result', (res) => {
  if (!res?.ok) return showToast(res?.message || 'Recovery failed!');
  guestId = res.guestId;
  localStorage.setItem(GUEST_ID_KEY, guestId);
  if (res.nickname) localStorage.setItem('gg_nick', res.nickname);
  if (res.avatar) { myAvatar = res.avatar; localStorage.setItem(AVATAR_KEY, myAvatar); }
  recoveryModal.classList.remove('open');
  registerGuest();
  showToast('Restored!');
});

socket.on('confessions_list', (list) => { confessionsList = Array.isArray(list) ? list : []; renderConfessionFeed(); });
socket.on('confession_new', (item) => { if (!item) return; confessionsList = [item, ...confessionsList.filter((x) => x.id !== item.id)].slice(0, 40); if (confessionView.classList.contains('open')) renderConfessionFeed(); });
socket.on('confession_updated', (item) => { if (!item) return; const prev = confessionsList.find((x) => x.id === item.id); if (prev && !item.myReaction) item.myReaction = prev.myReaction; confessionsList = confessionsList.map((x) => (x.id === item.id ? item : x)); if (confessionView.classList.contains('open')) renderConfessionFeed(); });
socket.on('confession_my_react', ({ id, myReaction }) => { confessionsList = confessionsList.map((x) => (x.id === id ? Object.assign({}, x, { myReaction }) : x)); if (confessionView.classList.contains('open')) renderConfessionFeed(); });
socket.on('confession_deleted', ({ id }) => { confessionsList = confessionsList.filter((x) => x.id !== id); if (confessionView.classList.contains('open')) renderConfessionFeed(); });
socket.on('confession_error', (msg) => showToast(msg));
socket.on('confession_notice', (msg) => showToast(msg));

socket.on('dm_history_result', ({ friendId, messages }) => {
  if (friendId !== activeFriendId) return;
  $('dmMessages').innerHTML = '';
  setDmTyping(false);
  (messages || []).forEach(appendDmBubble);
  if (messages?.length && messages[messages.length - 1].fromId === guestId) {
    updateDmSeenLabel(Boolean(messages[messages.length - 1].seen));
  }
});

socket.on('dm_receive', (msg) => {
  const isOpen = activeFriendId && (msg.fromId === activeFriendId || msg.toId === activeFriendId);
  if (isOpen) {
    if (msg.fromId !== guestId) setDmTyping(false);
    $('dmMessages').querySelectorAll('.dm-seen-label').forEach((el) => el.remove());
    appendDmBubble(msg);
    if (msg.fromId === guestId) updateDmSeenLabel(Boolean(msg.seen));
    else socket.emit('dm_mark_seen', { guestId, friendId: activeFriendId });
  } else if (msg.fromId !== guestId) {
    const f = (friendsState.friends || []).find((x) => x.guestId === msg.fromId);
    if (f) { f.unreadCount = (f.unreadCount || 0) + 1; f.lastMessage = msg.text; renderMessagesTab(); }
  }
  if (msg.fromId !== guestId) playBeep(540);
});

socket.on('dm_react_update', ({ msgId, reactions }) => { const row = $('dmMessages').querySelector(`.dm-msg-row[data-dm-id="${msgId}"]`); if (row) applyDmReactions(row, reactions); });
socket.on('dm_unsend_update', ({ msgId }) => { const row = $('dmMessages').querySelector(`.dm-msg-row[data-dm-id="${msgId}"]`); if (!row) return; row.dataset.unsent = '1'; const b = row.querySelector('.dm-bubble'); if (b) { b.className = 'dm-bubble unsent'; b.textContent = t('unsentText'); } applyDmReactions(row, {}); });
socket.on('dm_partner_typing', ({ fromId, isTyping }) => { if (activeFriendId === fromId) setDmTyping(isTyping); });
socket.on('dm_seen_update', ({ byId }) => { if (activeFriendId === byId) updateDmSeenLabel(true); });
socket.on('offline_dm_batch', (msgs) => { if (msgs?.length) showToast(`📩 ${msgs.length} offline message(s)`); });
socket.on('friend_notice', ({ message }) => showToast(message)); socket.on('friend_error', ({ message }) => showToast(message));

socket.on('private_room_created', ({ code }) => { $('privateCreateBox').style.display = 'none'; $('privateWaitingBox').style.display = 'block'; $('privateCodeText').textContent = code; });
socket.on('private_room_error', (msg) => showToast(msg));

const GROUP_LABEL_KEYS = { adda: 'grpAdda', cricket: 'grpCricket', anime: 'grpAnime', study: 'grpStudy' };
socket.on('group_joined', ({ roomKey, roomName, count, history }) => { currentGroupKey = roomKey; currentGroupName = roomName || ''; landingHeader.style.display = landingView.style.display = chatView.style.display = 'none'; groupView.style.display = 'flex'; groupTitleText.textContent = roomName || t(GROUP_LABEL_KEYS[roomKey] || 'groupRoomsBtn'); groupMemberCount.textContent = count; groupMessagesEl.innerHTML = ''; clearGroupReply(); (history || []).forEach(addGroupMessage); groupMsgInput.focus(); });
socket.on('group_message', (msg) => { addGroupMessage(msg); if (msg.senderId !== socket.id) playBeep(520); });
socket.on('group_system', ({ type, nickname, count }) => { groupMemberCount.textContent = count; addGroupSystem(`${nickname} ${type === 'join' ? t('joinedGroup') : t('leftGroup')}`); });
socket.on('group_warning', (msg) => addGroupSystem(msg, 'warn')); socket.on('group_kicked', (msg) => { showToast(msg); goHome(); });

socket.on('matched', ({ commonTags, matchedMood, isPrivate, partnerGuestId, partnerCountryCode, partnerCountryName }) => {
  clearTimeout(autoConnectTimer); clearUnreadTabAlert(); closePostChatModal(); hideRudePrompt();
  rudeWarningModal.classList.remove('open');
  privateModal.classList.remove('open'); groupsModal.classList.remove('open');
  landingHeader.style.display = landingView.style.display = groupView.style.display = 'none';
  chatView.style.display = 'flex';
  resetVoiceState(); resetPhotoState(); resetGameState(); clearReply(); clearEditMode();
  currentPartnerGuestId = partnerGuestId || null; syncAddFriendButtonState();
  currentChatIsPrivate = Boolean(isPrivate);
  chatState = 'connected'; confirmStop = false; hasUnread = false; chatTranscript = []; saveChatMenuBtn.style.display = 'none';
  myMsgSeq = strangerMsgSeq = 0; lastPartnerAway = false; messagesEl.innerHTML = '';
  setInputsEnabled(true); reportBtn.style.display = 'flex';

  const flagLabel = partnerCountryCode
    ? `${countryCodeToFlag(partnerCountryCode)} ${partnerCountryName || partnerCountryCode}`
    : '';
  currentPartnerCountryShown = Boolean(flagLabel);
  const baseStatus = currentChatIsPrivate ? t('privateStatus') : t('connectedStatus');
  setStatus('connected', flagLabel ? `${baseStatus} · ${flagLabel}` : baseStatus);
  addSystemMessage(currentChatIsPrivate ? t('privateConnected') : t('connected'));
  if (flagLabel) addSystemMessage(`📍 Stranger from: ${flagLabel}`, 'match-tag');
  if (commonTags?.length) addSystemMessage(t('commonPrefix') + commonTags.join(', '), 'match-tag');
  if (matchedMood) addSystemMessage(t('moodPrefix') + matchedMood, 'match-tag');
  showIcebreakers(); updateActionButton(); playBeep(700); msgInput.focus();
});

socket.on('partner_country_update', ({ partnerCountryCode, partnerCountryName } = {}) => {
  if (chatState !== 'connected' || !partnerCountryCode) return;
  const flagLabel = `${countryCodeToFlag(partnerCountryCode)} ${partnerCountryName || partnerCountryCode}`;
  const baseStatus = currentChatIsPrivate ? t('privateStatus') : t('connectedStatus');
  setStatus('connected', `${baseStatus} · ${flagLabel}`);
  if (!currentPartnerCountryShown) {
    currentPartnerCountryShown = true;
    addSystemMessage(`📍 Stranger from: ${flagLabel}`, 'match-tag');
  }
});

socket.on('message_sent', ({ id, text, replyTo, isRude }) => { clearSeenLabels(); addChatMessage('you', text, replyTo, id, { isRude }); });
socket.on('receive_message', ({ id, text, replyTo, blurred }) => { setTyping(false); addChatMessage('stranger', text, replyTo, id, { blurred }); playBeep(520); hasUnread = true; if (document.hidden) startUnreadTabAlert(); else notifySeenIfVisible(); });

// RUDE WORD CARD, UNSEND & WARNING POPUP WITH VIBRATION
socket.on('rude_word_detected', ({ id }) => {
  if (chatState !== 'connected' || !id) return;
  pendingRudeMsgId = id;
  rudePromptCard.classList.add('open');
  vibratePhone(30);
  scrollToBottom(messagesEl, true);
});

socket.on('message_unsent', ({ id, autoUnsent }) => {
  if (pendingRudeMsgId === id) hideRudePrompt();
  const row = messagesEl.querySelector(`.msg-row[data-msg-id="${id}"]`);
  if (row) {
    row.dataset.unsent = '1';
    row.querySelector('.msg-meta-row')?.remove();
    row.querySelector('.reaction-bar')?.remove();
    const bubble = row.querySelector('.bubble');
    if (bubble) {
      bubble.className = 'bubble unsent-msg';
      bubble.textContent = autoUnsent ? t('msgAutoUnsent') : t('unsentText');
    }
    applyReactionToRow(row, '');
  }
  const item = chatTranscript.find((m) => m.id === id);
  if (item) item.text = '[Message unsent]';
});

socket.on('rude_warning_popup', ({ strikes = 1, maxStrikes = 3, ended = false }) => {
  hideRudePrompt();
  vibratePhone([80, 50, 90]);
  playBeep(320);
  rudeWarnTitle.textContent = t('rudeWarnTitle');
  rudeWarnDesc.textContent = ended ? t('rudeWarnEndedDesc') : t('rudeWarnDesc');
  rudeWarnStrikePill.textContent = `Warning ${strikes} / ${maxStrikes}`;
  rudeWarningModal.classList.add('open');

  if (ended) {
    resetVoiceState(); resetPhotoState(); resetGameState(); clearReply(); clearEditMode();
    chatState = 'disconnected'; confirmStop = false; hasUnread = false; setInputsEnabled(false);
    reportBtn.style.display = 'none'; currentPartnerGuestId = null; syncAddFriendButtonState();
    setTyping(false); closeAllReactionBars(); removeIcebreakers();
    setStatus('disconnected', t('youDisconnected'));
    updateActionButton();
  }
});

socket.on('message_edited', ({ id, text }) => {
  const row = messagesEl.querySelector(`.msg-row[data-msg-id="${id}"]`);
  if (row && row.dataset.unsent !== '1') {
    const sp = row.querySelector('.msg-text');
    if (sp) sp.textContent = text;
    const bubble = row.querySelector('.bubble');
    if (bubble && !bubble.querySelector('.edited-tag')) {
      const tag = document.createElement('span');
      tag.className = 'edited-tag';
      tag.textContent = t('editedLabel');
      bubble.appendChild(tag);
    }
  }
  const item = chatTranscript.find((m) => m.id === id);
  if (item) item.text = `${text} (edited)`;
});

socket.on('tod_prompt', ({ mode, prompt, isCustom, by }) => { addTodCard(mode, prompt, isCustom, by); playBeep(640); });

socket.on('ttt_invite_received', () => { if (chatState === 'connected') { tttRequestBanner.classList.add('open'); playBeep(680); } });
socket.on('ttt_declined', () => addSystemMessage(t('tttDeclined'), 'pill'));
socket.on('ttt_start', ({ board, yourSymbol, yourTurn }) => { tttRequestBanner.classList.remove('open'); tttBoard = board; tttMySymbol = yourSymbol; tttMyTurn = yourTurn; tttGameOver = false; renderTttBoard(); tttModal.classList.add('open'); playBeep(720); });
socket.on('ttt_update', ({ board, yourTurn, winner, winLine }) => { tttBoard = board; tttMyTurn = yourTurn; tttGameOver = Boolean(winner); renderTttBoard(winLine, winner); if (winner) playBeep(780); });
socket.on('ttt_closed', () => tttModal.classList.remove('open'));

socket.on('voice_request_received', () => { if (chatState === 'connected' && !voiceAllowed) { voiceRequestBanner.classList.add('open'); playBeep(660); } });
socket.on('voice_accepted', () => { if (chatState !== 'connected') return; voiceAllowed = true; voiceRequestPending = false; voiceRequestBanner.classList.remove('open'); updateVoiceBtnUI(); addSystemMessage(t('voiceEnabledMsg'), 'match-tag'); playBeep(740); });
socket.on('voice_declined', () => { voiceRequestPending = false; addSystemMessage(t('voiceDeclinedMsg'), 'pill'); });
socket.on('voice_sent', ({ audio, duration }) => { clearSeenLabels(); addVoiceMessage('you', audio, duration); });
socket.on('receive_voice', ({ audio, duration }) => { setTyping(false); addVoiceMessage('stranger', audio, duration); playBeep(560); hasUnread = true; if (document.hidden) startUnreadTabAlert(); else notifySeenIfVisible(); });

socket.on('photo_request_received', () => { if (chatState === 'connected' && !photoAllowed) { photoRequestBanner.classList.add('open'); playBeep(680); } });
socket.on('photo_accepted', () => { if (chatState !== 'connected') return; photoAllowed = true; photoRequestPending = false; photoRequestBanner.classList.remove('open'); updatePhotoBtnUI(); addSystemMessage(t('photoEnabledMsg'), 'match-tag'); playBeep(760); });
socket.on('photo_declined', () => { photoRequestPending = false; addSystemMessage(t('photoDeclinedMsg'), 'pill'); });
socket.on('photo_sent', ({ image, viewOnce }) => { clearSeenLabels(); addPhotoMessage('you', image, viewOnce); });
socket.on('receive_photo', ({ image, viewOnce }) => { setTyping(false); addPhotoMessage('stranger', image, viewOnce); playBeep(580); hasUnread = true; if (document.hidden) startUnreadTabAlert(); else notifySeenIfVisible(); });

socket.on('partner_seen', () => { clearSeenLabels(); const myMsgs = messagesEl.querySelectorAll('.msg-row.you'); if (!myMsgs.length) return; const el = document.createElement('div'); el.className = 'seen-label'; el.textContent = t('seen'); myMsgs[myMsgs.length - 1].appendChild(el); scrollToBottom(messagesEl, false); });
socket.on('partner_presence', (isAway) => { if (chatState === 'connected' && isAway !== lastPartnerAway) { lastPartnerAway = isAway; addSystemMessage(isAway ? t('away') : t('back'), 'pill'); } });
socket.on('partner_reaction', ({ owner, seq, emoji }) => applyReactionToRow(messagesEl.querySelector(`.msg-row[data-msg-key="${owner}-${seq}"]`), emoji));
socket.on('warning_msg', (msg) => addSystemMessage(msg, 'warn')); socket.on('partner_typing', setTyping);

socket.on('global_announcement', ({ message }) => {
  if (!message) return;
  let bar = document.getElementById('adminBroadcastBar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'adminBroadcastBar';
    bar.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:9999;max-width:92vw;background:linear-gradient(135deg,#0ea5e9,#10b981);color:#fff;padding:12px 18px;border-radius:14px;box-shadow:0 12px 30px rgba(0,0,0,0.28);display:flex;align-items:center;gap:12px;font-size:0.88rem;font-weight:700;';
    document.body.appendChild(bar);
  }
  bar.innerHTML = `<span>📢 ${escapeHtml(message)}</span><button type="button" style="background:rgba(255,255,255,0.22);border:none;color:#fff;border-radius:8px;padding:4px 9px;cursor:pointer;font-weight:800;">✕</button>`;
  bar.querySelector('button').onclick = () => bar.remove();
  playBeep(760);
  vibratePhone([40, 40, 40]);
});

socket.on('talk_again_incoming', () => {
  if (chatState === 'disconnected') {
    if (!postChatModal.classList.contains('open')) openPostChatModal('stranger');
    talkAgainIncomingBox.style.display = 'block';
    playBeep(700);
  }
});
socket.on('talk_again_unavailable', () => {
  postTalkAgainBtn.disabled = true;
  postTalkAgainBtn.innerHTML = `🔄 <span>${t('talkAgainBtn')}</span>`;
  showToast(t('talkAgainUnavailable'));
});
socket.on('talk_again_declined', () => {
  postTalkAgainBtn.disabled = true;
  postTalkAgainBtn.innerHTML = `🔄 <span>${t('talkAgainBtn')}</span>`;
  showToast(t('talkAgainDeclined'));
});

socket.on('partner_disconnected', () => {
  resetVoiceState(); resetPhotoState(); resetGameState(); clearReply(); clearEditMode(); hideRudePrompt();
  chatState = 'disconnected'; confirmStop = false; hasUnread = false; setInputsEnabled(false);
  reportBtn.style.display = 'none'; currentPartnerGuestId = null; syncAddFriendButtonState();
  setTyping(false); closeAllReactionBars(); removeIcebreakers();
  setStatus('disconnected', t('disconnected')); addSystemMessage(t('disconnected'), 'pill');
  updateActionButton();
  if (autoConnect) {
    autoConnectTimer = setTimeout(() => { if (chatState === 'disconnected') beginSearchNow(); }, 1600);
  } else {
    openPostChatModal('stranger');
  }
});

socket.on('system_error', (msg) => { $('searchRadar')?.remove(); resetVoiceState(); resetPhotoState(); resetGameState(); clearReply(); clearEditMode(); hideRudePrompt(); chatState = 'disconnected'; hasUnread = false; setInputsEnabled(false); setTyping(false); setStatus('disconnected', msg); addSystemMessage(msg, 'warn'); updateActionButton(); });

// ==========================================
// PUSH NOTIFICATIONS & PWA
// ==========================================
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}
async function enablePushNotifications() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return showToast('Notifications not supported on this browser.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return showToast('Notification permission denied.');
  try {
    const res = await fetch('/vapid-public-key');
    const { key } = await res.json();
    if (!key) return showToast('Push keys not configured on server yet.');
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) });
    socket.emit('save_push_sub', { guestId, subscription: sub.toJSON() });
    showToast('🔔 Notifications enabled!');
  } catch (_) { showToast('Could not enable notifications.'); }
}
$('enablePushBtn').addEventListener('click', enablePushNotifications);

let deferredPwaPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPwaPrompt = e;
  if (localStorage.getItem('gg_pwa_dismissed') !== '1') $('pwaInstallBanner').classList.add('show');
});
$('pwaInstallBtn').addEventListener('click', async () => {
  if (!deferredPwaPrompt) return;
  deferredPwaPrompt.prompt();
  await deferredPwaPrompt.userChoice.catch(() => {});
  deferredPwaPrompt = null;
  $('pwaInstallBanner').classList.remove('show');
});
$('pwaDismissBtn').addEventListener('click', () => { localStorage.setItem('gg_pwa_dismissed', '1'); $('pwaInstallBanner').classList.remove('show'); });

function checkDirectRoomLink() {
  const code = new URLSearchParams(window.location.search).get('room');
  if (!code) return;
  const clean = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length < 4) return;
  requireAge(() => {
    socket.emit('join_private_room', { code: clean });
    window.history.replaceState({}, document.title, '/');
  });
}

applyTheme(themeMode); applyBubbleColor(bubbleColor); applyLanguage(); updateInterestsStatus();
checkDirectRoomLink();
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
