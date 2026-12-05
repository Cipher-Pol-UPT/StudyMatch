import { ArrowDown, ArrowUp, Camera, Paperclip, Check, ChevronLeft, CircleAlert, CornerUpLeft, EyeOff, Pencil, Reply, SmilePlus, Trash2, X } from 'lucide-react';
import { useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, type ElementType, type MouseEvent, type PointerEvent, type ReactNode, type Ref, type UIEventHandler } from 'react';
import type { WornItems } from '../../../types/store';
import { CosmeticName } from '../../cosmetics/Cosmetics';
import { Avatar } from '../../components/avatar/Avatar';
import { Button, IconButton } from '../../components/button/Button';
import { Spinner } from '../../components/progress/Progress';
import { useChatDrop, type ChatDropProps } from './useChatDrop';
import './chat.css';

export interface ChatLayoutProps {
  list: ReactNode;
  thread: ReactNode;
  // on a phone only one shows: the list, or the open conversation
  view: 'list' | 'thread';
  label: string;
}

// the Chats page: the chat list on the left, the open conversation on the right
export function ChatLayout({ list, thread, view, label }: ChatLayoutProps) {
  return <div className="sm-chat" data-view={view} aria-label={label} role="region">{list}{thread}</div>;
}

export interface ChatListPaneProps {
  title: string;
  showTitle?: boolean;
  actions?: ReactNode;
  // under the list, like the Blocked users link (#225)
  foot?: ReactNode;
  children?: ReactNode;
}

export function ChatListPane({ title, showTitle, actions, foot, children }: ChatListPaneProps) {
  return (
    <section className="sm-chat__list" aria-label={title}>
      <h1 className={showTitle ? 'sm-chat__list-title' : 'sm-visually-hidden'}>{title}</h1>
      {actions && <div className="sm-chat__list-head"><div className="sm-chat__new">{actions}</div></div>}
      <div className="sm-chat__rows">{children}</div>
      {foot && <div className="sm-chat__list-foot">{foot}</div>}
    </section>
  );
}

export interface ChatThreadProps {
  label: string;
  head?: ReactNode;
  // the message box, under the messages
  composer?: ReactNode;
  scrollRef?: Ref<HTMLDivElement>;
  onScroll?: UIEventHandler<HTMLDivElement>;
  // floats over the messages, like the New messages button
  overlay?: ReactNode;
  // a panel on the right of the messages, like the search results; it stops above the message box
  side?: ReactNode;
  // files can be dropped anywhere on it, to send them (#211)
  drop?: ChatDropProps;
  children?: ReactNode;
}

export function ChatThread({ label, head, composer, scrollRef, onScroll, overlay, side, drop, children }: ChatThreadProps) {
  const { handlers, zone } = useChatDrop(drop);
  return (
    <section className={side ? 'sm-chat__thread sm-chat__thread--side' : 'sm-chat__thread'} aria-label={label} {...handlers}>
      {zone}
      {head}
      <div className="sm-chat__scroll" ref={scrollRef} onScroll={onScroll}>{children}</div>
      {side}
      {overlay}
      {composer}
    </section>
  );
}

// where a new day starts among the messages
export function ChatDay({ label }: { label: string }) {
  return <div className="sm-chat__day"><span className="sm-eyebrow">{label}</span></div>;
}

// at the top while older messages load
export function ChatOlder({ label }: { label: string }) {
  return <div className="sm-chat__older"><Spinner size={16} label={label} />{label}</div>;
}

// shown instead of jumping down when a message arrives while you're reading older ones
export function ChatJump({ label, onClick }: { label: string; onClick: () => void }) {
  return <Button className="sm-chat__jump" size="sm" variant="black" icon={ArrowDown} onClick={onClick}>{label}</Button>;
}

export interface ChatHeadProps {
  wearing?: WornItems;
  name: string;
  // the chat's picture; initials when there's none
  avatarSrc?: string;
  subtitle?: string;
  backLabel: string;
  onBack: () => void;
  // their profile, when they have one: the picture and name link to it
  profileHref?: string;
  profileLabel?: string;
  // the router's link, like the app shell's
  linkAs?: ElementType;
  // on the right, like the search
  actions?: ReactNode;
  // a group chat's picture is square, a person's round
  group?: boolean;
  // they have the app open: a green dot on the picture and the subtitle in green, like "Online" (#223)
  online?: boolean;
  // a page of the chats that isn't a chat, like Blocked users, has no picture
  noAvatar?: boolean;
  // beside the name, like the developer badge (#546)
  badge?: ReactNode;
}

// who the conversation is with; the back button only shows on a phone
export function ChatHead({ name, avatarSrc, subtitle, backLabel, onBack, profileHref, profileLabel, linkAs, actions, group, online, noAvatar, badge, wearing }: ChatHeadProps) {
  const LinkAs = linkAs ?? 'a';
  const who = (
    <>
      {!noAvatar && <Avatar name={name} src={avatarSrc} size={40} wearing={wearing} shape={group ? 'square' : 'circle'} presence={online ? 'online' : undefined} />}
      <div className="sm-chat__head-text">
        <h2 className="sm-chat__head-name"><CosmeticName name={name} gradient={wearing?.NAME_GRADIENT} />{badge}</h2>
        {subtitle && <div className={online ? 'sm-chat__head-sub sm-chat__head-sub--online' : 'sm-chat__head-sub'}>{subtitle}</div>}
      </div>
    </>
  );
  return (
    <header className="sm-chat__head">
      <IconButton className="sm-chat__back" icon={ChevronLeft} label={backLabel} variant="ghost" onClick={onBack} />
      {profileHref
        ? <LinkAs href={profileHref} to={linkAs ? profileHref : undefined} className="sm-chat__who sm-chat__who--link" aria-label={profileLabel}>{who}</LinkAs>
        : <div className="sm-chat__who">{who}</div>}
      {actions && <div className="sm-chat__head-actions">{actions}</div>}
    </header>
  );
}

// a person in a list with something to do on the right, like Unblock (#225)
export function ChatPersonRow({ name, avatarSrc, subtitle, action, badge, wearing }: { wearing?: WornItems; name: string; avatarSrc?: string; subtitle?: string; action?: ReactNode; badge?: ReactNode }) {
  return (
    <li className="sm-person sm-person--row">
      <Avatar name={name} src={avatarSrc} size={40} wearing={wearing} />
      <span className="sm-person__text">
        <span className="sm-person__name"><CosmeticName name={name} gradient={wearing?.NAME_GRADIENT} />{badge}</span>
        {subtitle && <span className="sm-person__sub">{subtitle}</span>}
      </span>
      {action}
    </li>
  );
}

export interface ChatSheetProps {
  label: string;
  title: ReactNode;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
}

// a panel on the right of the conversation, under its head, like the search results
export function ChatSheet({ label, title, closeLabel, onClose, children }: ChatSheetProps) {
  return (
    <aside className="sm-chat__sheet" aria-label={label}>
      <div className="sm-chat__sheet-head">
        <h3>{title}</h3>
        <IconButton icon={X} label={closeLabel} variant="ghost" onClick={onClose} />
      </div>
      <div className="sm-chat__sheet-body">{children}</div>
    </aside>
  );
}

export interface ChatResultProps {
  gradient?: string;
  author: string;
  time: string;
  dateTime: string;
  // the text, with what was searched for in <mark>
  children: ReactNode;
  onClick: () => void;
}

// a search result: who, when, and the words that matched; clicking it goes to the message
export function ChatResult({ author, gradient, time, dateTime, children, onClick }: ChatResultProps) {
  return (
    <li>
      <button type="button" className="sm-chat__result" onClick={onClick}>
        <span className="sm-chat__result-meta"><b><CosmeticName name={author} gradient={gradient} /></b><time dateTime={dateTime}>{time}</time></span>
        <span className="sm-chat__result-text">{children}</span>
      </button>
    </li>
  );
}

export interface ChatStartProps {
  wearing?: WornItems;
  name: string;
  avatarSrc?: string;
  group?: boolean;
  children?: ReactNode;
}

// the top of a conversation: who it's with, and a word on how to begin
export function ChatStart({ name, avatarSrc, group, children, wearing }: ChatStartProps) {
  return (
    <div className="sm-chat__start">
      <Avatar name={name} src={avatarSrc} size={64} wearing={wearing} shape={group ? 'square' : 'circle'} />
      <h3><CosmeticName name={name} gradient={wearing?.NAME_GRADIENT} /></h3>
      {children && <p>{children}</p>}
    </div>
  );
}

export interface ChatPersonProps {
  wearing?: WornItems;
  name: string;
  subtitle: string;
  tag?: string;
  // picking several, like the members of a new group chat: picked shows a check, and the row toggles
  picked?: boolean;
  disabled?: boolean;
  onPick: () => void;
}

// someone to message, a row of the New message search
export function ChatPerson({ name, subtitle, tag, picked, disabled, onPick, wearing }: ChatPersonProps) {
  return (
    <li>
      <button type="button" className="sm-person sm-person--pick" onClick={onPick} disabled={disabled} aria-pressed={picked}>
        <Avatar name={name} size={38} wearing={wearing} />
        <span className="sm-person__text">
          <span className="sm-person__name"><CosmeticName name={name} gradient={wearing?.NAME_GRADIENT} /></span>
          <span className="sm-person__sub">{subtitle}</span>
        </span>
        {picked ? <span className="sm-person__check"><Check size={13} strokeWidth={2.5} aria-hidden /></span> : tag && <span className="sm-person__tag">{tag}</span>}
      </button>
    </li>
  );
}

export interface ChatPictureProps {
  // the picture picked so far
  src?: string;
  label: string;
  removeLabel: string;
  onPick: (file: File) => void;
  onRemove: () => void;
}

// a group chat's optional picture: a dashed square to pick a PNG or JPEG, then the picture with an X
export function ChatPicture({ src, label, removeLabel, onPick, onRemove }: ChatPictureProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="sm-chat__picture">
      <button type="button" className="sm-chat__picture-pick" aria-label={label} title={label} onClick={() => input.current?.click()}>
        {src ? <img src={src} alt="" /> : <Camera size={20} aria-hidden />}
      </button>
      {src && <IconButton className="sm-chat__picture-remove" icon={X} label={removeLabel} size="sm" variant="secondary" onClick={onRemove} />}
      <input ref={input} type="file" accept="image/png,image/jpeg" hidden
        onChange={event => {
          const file = event.target.files?.[0];
          // the same file can be picked again after taking it off
          event.target.value = '';
          if (file) onPick(file);
        }} />
    </div>
  );
}

export function ChatPeople({ label, children }: { label: string; children: ReactNode }) {
  return <ul className="sm-chat__people" aria-label={label}>{children}</ul>;
}

// the chat list (#201), its rows newest first
export function ChatRows({ label, children }: { label: string; children: ReactNode }) {
  return <ul className="sm-chat__row-list" aria-label={label}>{children}</ul>;
}

export interface ChatRowProps {
  wearing?: WornItems;
  name: string;
  avatarSrc?: string;
  // a group chat's picture is square, a person's round
  group?: boolean;
  // a line of the latest message, like "You: on my way"
  preview: string;
  time?: string;
  dateTime?: string;
  unread: number;
  // read out with the count, like "3 unread"
  unreadLabel?: string;
  href: string;
  // the chat that's open
  current?: boolean;
  // the router's link, like the app shell's
  linkAs?: ElementType;
  // the other person in a DM has the app open: a green dot on the picture, read out as onlineLabel (#223)
  online?: boolean;
  onlineLabel?: string;
  // beside the name, like the developer badge (#546)
  badge?: ReactNode;
}

// one chat in the list: picture, name, the latest message, when, and how many you haven't read
export function ChatRow({ name, avatarSrc, group, preview, time, dateTime, unread, unreadLabel, href, current, linkAs, online, onlineLabel, badge, wearing }: ChatRowProps) {
  const LinkAs = linkAs ?? 'a';
  return (
    <li>
      <LinkAs href={href} to={linkAs ? href : undefined} className={`sm-chat__row${unread ? ' sm-chat__row--unread' : ''}`}
        aria-current={current ? 'page' : undefined}>
        <Avatar name={name} src={avatarSrc} size={46} wearing={wearing} shape={group ? 'square' : 'circle'} presence={online ? 'online' : undefined} />
        <span className="sm-chat__row-text">
          <span className="sm-chat__row-name"><CosmeticName name={name} gradient={wearing?.NAME_GRADIENT} />{badge}{online && onlineLabel && <span className="sm-visually-hidden">, {onlineLabel}</span>}</span>
          <span className="sm-chat__row-last">{preview}</span>
        </span>
        <span className="sm-chat__row-side">
          {time && <time className="sm-chat__row-time" dateTime={dateTime}>{time}</time>}
          {unread > 0 && (
            <span className="sm-chat__badge">
              <span aria-hidden>{unread}</span>
              <span className="sm-visually-hidden">{unreadLabel ?? unread}</span>
            </span>
          )}
        </span>
      </LinkAs>
    </li>
  );
}

export interface ChatMessagesProps {
  label: string;
  children: ReactNode;
}

// the messages of a conversation, read out as they arrive
export function ChatMessages({ label, children }: ChatMessagesProps) {
  return <div className="sm-chat__messages" role="log" aria-label={label}>{children}</div>;
}

// the original a reply quotes, above it: who wrote it and one line of it. Clicking it goes to the original.
// gone: the original was deleted, so there's only `text` saying so, in grey and not clickable
export interface ChatQuote {
  gradient?: string;
  author?: string;
  text: string;
  gone?: boolean;
  // read out for the button, like "Go to Ana's message"
  label?: string;
  onClick?: () => void;
}

// one emoji under a message, with how many reacted with it. mine: yours is this one, so it's highlighted
export interface ChatReaction {
  emoji: string;
  count: number;
  mine: boolean;
  // who reacted, shown on hover, like "You and Ana"
  title: string;
  // read out for the button, like "❤️ 2, take yours off"
  label: string;
}

export interface ChatMessageProps {
  wearing?: WornItems;
  // on the message's row, for going to it
  id?: string;
  // the text, or the text with its @mentions marked (ChatMention, #240)
  text: ReactNode;
  // it mentions you: the bubble is highlighted (#240)
  mentioned?: boolean;
  // a sticker instead of the text, bigger and without a bubble (#215)
  sticker?: ReactNode;
  // a GIF instead of the text, without a bubble either (#213)
  gif?: ReactNode;
  // when it was sent: shown as `time`, `dateTime` is the machine-readable one
  time: string;
  dateTime: string;
  mine?: boolean;
  // the first of a run by the same person, which shows who and when
  first?: boolean;
  author?: string;
  // beside the author's name, like the developer badge (#546)
  authorBadge?: ReactNode;
  // the author's picture; their initials when there's none
  avatarSrc?: string;
  // the author has the app open, a green dot on their picture (#223)
  online?: boolean;
  // from someone you blocked: only this button shows, and clicking it shows the message (GR9, #225)
  hidden?: { label: string; onShow: () => void };
  // "(edited)" after the text, with when in its tooltip
  editedLabel?: string;
  editedTitle?: string;
  // 'sending' until the backend confirms it, 'failed' with Retry and Discard
  status?: 'sending' | 'failed';
  statusLabel?: string;
  retryLabel?: string;
  discardLabel?: string;
  onRetry?: () => void;
  onDiscard?: () => void;
  // Edit and Delete, on hover or focus, for your own messages
  toolsLabel?: string;
  editLabel?: string;
  deleteLabel?: string;
  onEdit?: () => void;
  // shift: Delete was clicked holding Shift, which skips the question
  onDelete?: (shift: boolean) => void;
  // shown instead of the text while it's being edited, a ChatMessageEditor
  editor?: ReactNode;
  // what it replies to (#219)
  quote?: ChatQuote;
  // its files, a ChatFiles under the text; without text there's no bubble (#211)
  files?: ReactNode;
  // Reply, on hover or focus, for any message the backend has
  replyLabel?: string;
  onReply?: () => void;
  // the reactions under it (#217): clicking one picks that emoji, or takes yours off if it's yours
  reactions?: ChatReaction[];
  onReaction?: (emoji: string) => void;
  // Add reaction, in the tools and after the reactions; it gets the button, for the picker to sit by it
  reactLabel?: string;
  onAddReaction?: (button: HTMLElement) => void;
  // double clicking or double tapping the message, which reacts with a heart
  onDoubleTap?: () => void;
  // the picker is open for it, so its tools stay on screen
  picking?: boolean;
}

// two taps closer than this are a double tap
const DOUBLE_TAP_MS = 300;
// a double click on these is theirs, not the message's
const OWN_CLICKS = 'button, a, textarea, input';

export function ChatMessage({ id, text, time, dateTime, mine = false, first = true, author, authorBadge, avatarSrc, online, wearing, hidden, editedLabel, editedTitle, status, statusLabel, retryLabel, discardLabel, onRetry, onDiscard,
  toolsLabel, editLabel = '', deleteLabel = '', onEdit, onDelete, editor, quote, replyLabel = '', onReply,
  reactions, onReaction, reactLabel = '', onAddReaction, onDoubleTap, picking, files, sticker, gif, mentioned }: ChatMessageProps) {
  const cls = ['sm-msg', mine && 'sm-msg--mine', mentioned && 'sm-msg--mentioned', first && 'sm-msg--first', status === 'sending' && 'sm-msg--sending', picking && 'sm-msg--picking'].filter(Boolean).join(' ');
  // touch screens don't always send a double click, so two taps are counted here
  const lastTap = useRef(0);
  const touched = useRef(false);
  const tapped = (event: PointerEvent<HTMLDivElement>) => {
    touched.current = event.pointerType === 'touch';
    if (!touched.current || !onDoubleTap || (event.target as Element).closest(OWN_CLICKS)) return;
    if (event.timeStamp - lastTap.current < DOUBLE_TAP_MS) {
      lastTap.current = 0;
      onDoubleTap();
    } else {
      lastTap.current = event.timeStamp;
    }
  };
  const doubleClicked = (event: MouseEvent<HTMLDivElement>) => {
    if (touched.current || !onDoubleTap || (event.target as Element).closest(OWN_CLICKS)) return;
    onDoubleTap();
  };
  // a double click sends a heart, so its second press doesn't select the word under it too.
  // It's a shortcut for the mouse (React is the way with a keyboard), so it's listened to here and not on the line
  const line = useRef<HTMLDivElement>(null);
  const doubleTaps = !!onDoubleTap;
  const editing = !!editor;
  useEffect(() => {
    const element = line.current;
    if (!element || !doubleTaps) return undefined;
    const pressed = (event: globalThis.MouseEvent) => { if (event.detail > 1) event.preventDefault(); };
    element.addEventListener('mousedown', pressed);
    return () => element.removeEventListener('mousedown', pressed);
  }, [doubleTaps, editing]);
  return (
    <div className={cls} id={id}>
      {!mine && <div className="sm-msg__avatar">{first && author && <Avatar name={author} src={avatarSrc} size={36} wearing={wearing} presence={online ? 'online' : undefined} />}</div>}
      <div className="sm-msg__main">
        {first && (
          <div className="sm-msg__meta">
            {!mine && author && <b><CosmeticName name={author} gradient={wearing?.NAME_GRADIENT} />{authorBadge}</b>}
            <time dateTime={dateTime}>{time}</time>
          </div>
        )}
        {hidden && <button type="button" className="sm-msg__hidden" onClick={hidden.onShow}><EyeOff size={14} aria-hidden />{hidden.label}</button>}
        {!hidden && quote && <ChatMessageQuote {...quote} />}
        {hidden ? null : editor ?? (
          <div className="sm-msg__line" ref={line} onPointerUp={tapped} onDoubleClick={doubleClicked}>
            {sticker ? <div className="sm-msg__sticker">{sticker}</div> : gif ? <div className="sm-msg__gif">{gif}</div> : files ? (
              <div className="sm-msg__stack">
                {text && <div className="sm-msg__bubble">{text}{editedLabel && <span className="sm-msg__edited" title={editedTitle}>{editedLabel}</span>}</div>}
                {files}
              </div>
            ) : <div className="sm-msg__bubble">{text}{editedLabel && <span className="sm-msg__edited" title={editedTitle}>{editedLabel}</span>}</div>}
            {(onAddReaction || onReply || onEdit || onDelete) && (
              <div className="sm-msg__tools" role="toolbar" aria-label={toolsLabel}>
                {onAddReaction && <IconButton icon={SmilePlus} label={reactLabel} size="sm" variant="ghost" aria-haspopup="dialog" aria-expanded={picking ?? false}
                  onClick={(event: MouseEvent<HTMLButtonElement>) => onAddReaction(event.currentTarget)} />}
                {onReply && <IconButton icon={Reply} label={replyLabel} size="sm" variant="ghost" onClick={onReply} />}
                {onEdit && <IconButton icon={Pencil} label={editLabel} size="sm" variant="ghost" onClick={onEdit} />}
                {onDelete && <IconButton icon={Trash2} label={deleteLabel} size="sm" variant="ghost" className="sm-msg__delete"
                  onClick={(event: MouseEvent) => onDelete(event.shiftKey)} />}
              </div>
            )}
          </div>
        )}
        {!hidden && reactions && reactions.length > 0 && (
          <div className="sm-reactions">
            {reactions.map(reaction => (
              <button key={reaction.emoji} type="button" className={`sm-reaction${reaction.mine ? ' sm-reaction--mine' : ''}`}
                aria-pressed={reaction.mine} aria-label={reaction.label} title={reaction.title} onClick={() => onReaction?.(reaction.emoji)}>
                <span aria-hidden>{reaction.emoji}</span><span aria-hidden>{reaction.count}</span>
              </button>
            ))}
            {onAddReaction && (
              <button type="button" className="sm-reaction sm-reaction--add" aria-label={reactLabel} title={reactLabel} aria-haspopup="dialog"
                onClick={event => onAddReaction(event.currentTarget)}>
                <SmilePlus size={14} aria-hidden />
              </button>
            )}
          </div>
        )}
        {status === 'sending' && <span className="sm-msg__status">{statusLabel}</span>}
        {status === 'failed' && (
          <div className="sm-msg__failed">
            <CircleAlert size={14} aria-hidden />{statusLabel}
            {onRetry && <button type="button" onClick={onRetry}>{retryLabel}</button>}
            {onDiscard && <button type="button" onClick={onDiscard}>{discardLabel}</button>}
          </div>
        )}
      </div>
    </div>
  );
}

function ChatMessageQuote({ author, gradient, text, gone, label, onClick }: ChatQuote) {
  if (gone || !onClick) {
    return <span className={`sm-msg__quote${gone ? ' sm-msg__quote--gone' : ''}`}><CornerUpLeft size={13} aria-hidden />{author && <b><CosmeticName name={author} gradient={gradient} /></b>}<span>{text}</span></span>;
  }
  return (
    <button type="button" className="sm-msg__quote" aria-label={label} onClick={onClick}>
      <CornerUpLeft size={13} aria-hidden />{author && <b><CosmeticName name={author} gradient={gradient} /></b>}<span>{text}</span>
    </button>
  );
}

export interface ChatReplyBarProps {
  // "Replying to <b>Ana</b>"
  title: ReactNode;
  // one line of the message being answered
  preview: string;
  cancelLabel: string;
  onCancel: () => void;
}

// who's typing, above the message box; empty when nobody is, but it keeps its place so the messages don't jump (#223)
export function ChatTyping({ text }: { text?: string }) {
  return (
    <div className="sm-chat__typing" aria-live="polite">
      {text && <><span className="sm-dots" aria-hidden><i /><i /><i /></span>{text}</>}
    </div>
  );
}

// above the message box while you answer a message, with an X to stop
export function ChatReplyBar({ title, preview, cancelLabel, onCancel }: ChatReplyBarProps) {
  return (
    <div className="sm-composer__bar">
      <Reply size={15} aria-hidden />
      <span className="sm-composer__bar-text">{title}<span className="sm-composer__bar-preview"> · {preview}</span></span>
      <IconButton icon={X} label={cancelLabel} size="sm" variant="ghost" onClick={onCancel} />
    </div>
  );
}

export interface ChatMessageEditorProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onSave: () => void;
  onCancel: () => void;
  // "Esc to cancel · Enter to save", with the keys in <kbd>
  hint: ReactNode;
  error?: string;
}

// a message's text being edited in place: Enter saves, Esc cancels, Shift+Enter adds a line
export function ChatMessageEditor({ label, value, onChange, onSave, onCancel, hint, error }: ChatMessageEditorProps) {
  const id = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  // opens with the cursor at the end of the text
  useEffect(() => {
    const box = input.current;
    if (!box) return;
    box.focus();
    box.setSelectionRange(box.value.length, box.value.length);
  }, []);
  useLayoutEffect(() => {
    const box = input.current;
    if (!box) return;
    box.style.height = 'auto';
    box.style.height = `${Math.min(box.scrollHeight, COMPOSER_MAX_HEIGHT)}px`;
  }, [value]);

  return (
    <div className="sm-msg__edit">
      <label className="sm-visually-hidden" htmlFor={`${id}-input`}>{label}</label>
      <textarea ref={input} id={`${id}-input`} rows={1} value={value}
        aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : `${id}-hint`}
        onChange={event => onChange(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Escape') {
            event.preventDefault();
            onCancel();
          } else if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            onSave();
          }
        }} />
      {error && <span className="sm-composer__error" id={`${id}-error`} role="alert">{error}</span>}
      <span className="sm-msg__edit-hint" id={`${id}-hint`}>{hint}</span>
    </div>
  );
}

export interface ChatComposerProps {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  sendLabel: string;
  // the most characters a message can have; the count shows in the last 200
  max: number;
  error?: string;
  // Arrow up in an empty box, to edit your last message
  onEditLast?: () => boolean;
  // lets the page put the cursor back in the box, after editing a message
  inputRef?: Ref<{ focus: () => void; moveCaret?: (caret: number) => void }>;
  // above the box, like the ChatReplyBar
  above?: ReactNode;
  // Esc in the box, like stopping a reply; true when it did something
  onEscape?: () => boolean;
  // files (#211): the paperclip, pasting them, and the cards of the ones added
  onAddFiles?: (files: File[]) => void;
  addFilesLabel?: string;
  accept?: string;
  files?: ReactNode;
  // some are added and all can be sent, so the text can be empty
  filesReady?: boolean;
  // one of them can't be sent, so nothing can until it's taken off
  filesInvalid?: boolean;
  // buttons at the start of the box, like the sticker one (#215)
  tools?: ReactNode;
  // a ChatMentionList open over the box (#240): its id and the option the arrows are on, and the keys it takes first
  suggestions?: { list: ReactNode; id: string; activeId?: string; onKey: (key: string) => boolean };
  // where the cursor is after each change, for what's being typed after @
  onCaret?: (caret: number) => void;
}

const COMPOSER_MAX_HEIGHT = 160;

// the message box: grows with the text, Enter sends and Shift+Enter adds a line
export function ChatComposer({ label, placeholder, value, onChange, onSend, sendLabel, max, error, onEditLast, inputRef, above, onEscape,
  onAddFiles, addFilesLabel = '', accept, files, filesReady, filesInvalid, tools, suggestions, onCaret }: ChatComposerProps) {
  const id = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  useImperativeHandle(inputRef, () => ({
    focus: () => input.current?.focus(),
    // after the page changes the text, like a picked mention
    moveCaret: (caret: number) => requestAnimationFrame(() => { input.current?.focus(); input.current?.setSelectionRange(caret, caret); }),
  }), []);
  // counted without the spaces around it, like the backend does before its limit
  const length = value.trim().length;
  const over = length > max;
  const canSend = (length > 0 || !!filesReady) && !over && !filesInvalid;
  const picker = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    const box = input.current;
    if (!box) return;
    box.style.height = 'auto';
    box.style.height = `${Math.min(box.scrollHeight, COMPOSER_MAX_HEIGHT)}px`;
  }, [value]);

  const send = () => {
    if (canSend) onSend();
    input.current?.focus();
  };

  return (
    <div className="sm-composer">
      {suggestions?.list}
      {above}
      {files}
      <div className="sm-composer__box">
        {tools}
        {onAddFiles && (
          <>
            <IconButton icon={Paperclip} label={addFilesLabel} variant="ghost" size="sm" className="sm-composer__attach" title={addFilesLabel}
              onClick={() => picker.current?.click()} />
            <input ref={picker} type="file" multiple hidden accept={accept} tabIndex={-1}
              onChange={event => { onAddFiles(Array.from(event.target.files ?? [])); event.target.value = ''; }} />
          </>
        )}
        <label className="sm-visually-hidden" htmlFor={`${id}-input`}>{label}</label>
        <textarea ref={input} id={`${id}-input`} className="sm-composer__input" rows={1} placeholder={placeholder} value={value}
          aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}
          {...(onCaret ? { role: 'combobox', 'aria-autocomplete': 'list' as const, 'aria-expanded': !!suggestions,
            'aria-controls': suggestions?.id, 'aria-activedescendant': suggestions?.activeId } : {})}
          onChange={event => { onChange(event.target.value); onCaret?.(event.target.selectionStart); }}
          onSelect={event => onCaret?.(event.currentTarget.selectionStart)}
          onBlur={() => onCaret?.(-1)}
          // a pasted image (a screenshot) is added as a file, text pastes as usual
          onPaste={event => {
            const pasted = Array.from(event.clipboardData.files);
            if (!onAddFiles || !pasted.length) return;
            event.preventDefault();
            onAddFiles(pasted);
          }}
          onKeyDown={event => {
            if (suggestions && !event.nativeEvent.isComposing && suggestions.onKey(event.key)) {
              event.preventDefault();
              return;
            }
            if (event.key === 'Escape' && onEscape?.()) {
              event.preventDefault();
              return;
            }
            if (event.key === 'ArrowUp' && !value && onEditLast?.()) {
              event.preventDefault();
              return;
            }
            if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            send();
          }} />
        <button type="button" className="sm-composer__send" aria-label={sendLabel} disabled={!canSend} onClick={send}>
          <ArrowUp aria-hidden />
        </button>
      </div>
      {(error || length > max - 200) && (
        <div className="sm-composer__foot">
          {error && <span className="sm-composer__error" id={`${id}-error`} role="alert">{error}</span>}
          {length > max - 200 && (
            <span className={`sm-composer__count${over ? ' sm-composer__count--over' : ''}`}>{length} / {max}</span>
          )}
        </div>
      )}
    </div>
  );
}

export interface ChatMentionOption {
  wearing?: WornItems;
  key: string;
  name: string;
  // under the name, like their role and number
  detail?: string;
  avatarSrc?: string;
}

export interface ChatMentionListProps {
  id: string;
  label: string;
  options: ChatMentionOption[];
  // the one the arrows are on
  active: number;
  onPick: (option: ChatMentionOption) => void;
}

// the members to mention after @ (#240), over the message box. Clicking one picks it; the box keeps the focus.
// Each option's id is the list's id and its key, `${id}-${key}`, for the box's aria-activedescendant
export function ChatMentionList({ id, label, options, active, onPick }: ChatMentionListProps) {
  return (
    <ul className="sm-mentions" id={id} role="listbox" aria-label={label}>
      {options.map((option, index) => (
        <li key={option.key} id={`${id}-${option.key}`} role="option" aria-selected={index === active}
          className={`sm-mentions__option${index === active ? ' sm-mentions__option--active' : ''}`}
          onMouseDown={event => { event.preventDefault(); onPick(option); }}>
          <Avatar name={option.name} src={option.avatarSrc} size={28} wearing={option.wearing} />
          <span className="sm-mentions__name"><CosmeticName name={option.name} gradient={option.wearing?.NAME_GRADIENT} /></span>
          {option.detail && <span className="sm-mentions__detail">{option.detail}</span>}
        </li>
      ))}
    </ul>
  );
}

// an @name in a message's text (#240)
export function ChatMention({ children, me }: { children: ReactNode; me?: boolean }) {
  return <span className={`sm-mention${me ? ' sm-mention--me' : ''}`}>{children}</span>;
}
