import React, { useCallback, useEffect, useRef, useState } from "react";
import "./CommentsList.css";

// Same reactions as PostCard, so a comment reacted to with a mix of types
// shows that mix, not just a bare number, same as the post itself.
import { REACTION_DISPLAY_ORDER, REACTION_EMOJI, REACTION_LABEL, REACTION_ORDER } from "./ReactionStack";

const initials = (name) =>
  (name || "")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

function Avatar({ name, src, size = "md", onClick }) {
  return (
    <div
      className={`bond-comments__avatar bond-comments__avatar--${size}`}
      onClick={onClick}
      role={onClick ? "button" : undefined}
    >
      {src ? <img src={src} alt="" /> : <span>{initials(name)}</span>}
    </div>
  );
}

function VerifiedBadge() {
  return (
    <svg className="bond-comments__verified" viewBox="0 0 24 24" fill="currentColor" aria-label="verified">
      <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
    </svg>
  );
}

function ChevronIcon({ flipped }) {
  return (
    <svg
      className={`bond-comments__chevron ${flipped ? "bond-comments__chevron--flipped" : ""}`}
      viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ReactionSummary({ counts, myReaction }) {
  const total = Object.values(counts || {}).reduce((sum, c) => sum + c, 0);
  const orderIndex = (name) => REACTION_DISPLAY_ORDER.indexOf(name);
  let top = Object.entries(counts || {})
    .filter(([name, c]) => c > 0 && REACTION_EMOJI[name])
    .sort((a, b) => (b[1] - a[1]) || (orderIndex(a[0]) - orderIndex(b[0])))
    .slice(0, 3)
    .map(([name]) => name);
  // Your own reaction should always be represented in the stack, even if it
  // didn't make the top 3 by raw count.
  if (myReaction && REACTION_EMOJI[myReaction] && !top.includes(myReaction)) {
    top = [myReaction, ...top].slice(0, 3);
  }

  if (top.length === 0) return null;

  return (
    <div className="bond-comments__reaction-summary">
      <span className="bond-comments__reaction-stack" aria-hidden="true">
        {top.map((name) => (
          <span key={name} className="bond-comments__reaction-emoji" title={name}>{REACTION_EMOJI[name]}</span>
        ))}
      </span>
      <span className="bond-comments__reaction-count">{total}</span>
    </div>
  );
}

function SmileIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 14.5a4.5 4.5 0 0 0 7 0" />
      <path d="M9 9.5h.01M15 9.5h.01" />
    </svg>
  );
}

// The reaction row a comment's React button opens. Arrow keys move along the
// row, Escape closes it; `current` is the viewer's own reaction (picking it
// again removes it).
function ReactionPicker({ current, onPick, onClose, focusOnOpen }) {
  const rowRef = useRef(null);
  useEffect(() => {
    if (!focusOnOpen || !rowRef.current) return;
    (rowRef.current.querySelector('[aria-pressed="true"]') || rowRef.current.querySelector("button"))?.focus();
  }, [focusOnOpen]);

  const onKeyDown = (e) => {
    if (e.key === "Escape") {
      // Close only the picker — don't let Esc bubble on to a host modal.
      e.stopPropagation();
      onClose();
      return;
    }
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const buttons = [...rowRef.current.querySelectorAll("button")];
    const next = buttons[(buttons.indexOf(document.activeElement) + step + buttons.length) % buttons.length];
    next?.focus();
  };

  return (
    <div
      ref={rowRef}
      className="bond-comments__picker"
      role="group"
      aria-label="Choose a reaction"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={onKeyDown}
    >
      {REACTION_ORDER.map((name) => (
        <button
          key={name}
          type="button"
          title={name}
          aria-label={`React with ${REACTION_LABEL[name]}`}
          aria-pressed={current === name}
          className={`bond-comments__picker-btn ${current === name ? "bond-comments__picker-btn--active" : ""}`}
          onClick={() => onPick(name)}
        >
          {REACTION_EMOJI[name]}
        </button>
      ))}
    </div>
  );
}

function ReplyComposer({ onSubmit, onCancel, placeholder = "Reply…", renderAddon }) {
  const [value, setValue] = useState("");
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const inputRef = useRef(null);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);
  // onSubmit may return a promise. If it resolves to `false` or rejects, the
  // reply was not posted: keep what was typed so it can be sent again.
  const submit = async () => {
    const trimmed = value.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setFailed(false);
    let ok = true;
    try {
      ok = (await onSubmit(trimmed)) !== false;
    } catch {
      ok = false;
    }
    if (!mounted.current) return;
    setSending(false);
    if (ok) setValue("");
    else setFailed(true);
  };
  return (
    <div className="bond-comments__composer-wrap">
      <div className="bond-comments__composer bond-comments__composer--reply">
        <div className={`bond-comments__composer-field ${renderAddon ? "bond-comments__composer--addon" : ""}`}>
          <textarea
            ref={inputRef}
            rows={1}
            value={value}
            placeholder={placeholder}
            aria-label={placeholder}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              } else if (e.key === "Escape") {
                // Close only this composer — don't let Esc bubble on to a host
                // modal (antd closes the whole post modal on Esc).
                e.stopPropagation();
                onCancel && onCancel();
              }
            }}
            autoFocus
          />
          {/* Host-supplied control inside the field (e.g. an emoji button). */}
          {renderAddon ? (
            <span className="bond-comments__composer-addon">{renderAddon({ inputRef, value, onChange: setValue })}</span>
          ) : null}
        </div>
        {/* Enter still submits; the button is for touch keyboards, where Enter
            is not an obvious "send". */}
        <button type="button" className="bond-comments__composer-send" disabled={!value.trim() || sending} onClick={submit}>
          {sending ? "Posting…" : "Post"}
        </button>
      </div>
      {failed ? (
        <p role="alert" className="bond-comments__composer-error">Your reply was not posted. Try again.</p>
      ) : null}
    </div>
  );
}

/**
 * A single comment (or reply) node — presentational except for the four
 * callbacks (onReact/onSubmitReply/onAuthorClick/onRequireAuth), which carry
 * real API calls / navigation / auth-gating the host owns. Reaction picker,
 * replies-visible toggle, and the reply composer's open/closed state are
 * pure UI state kept local, same as the reference design.
 */
function CommentNode({
  comment,
  nested = false,
  hasAuthSession,
  onRequireAuth,
  onReact,
  onAuthorClick,
  onSubmitReply,
  currentUserAvatarUrl,
  authorWrapper = (children) => children,
  repliesLabel = (n) => (n === 1 ? "Reply" : "Replies"),
  renderComposerAddon,
}) {
  const [showReplies, setShowReplies] = useState(false);
  const [replying, setReplying] = useState(false);
  // The picker opens on a click/tap/Enter of React (and stays until a choice,
  // Escape or a press elsewhere), or just while a mouse hovers the button.
  const [picker, setPicker] = useState({ open: false, pinned: false, focus: false });
  const pickerCloseTimer = useRef(null);
  const anchorRef = useRef(null);
  const reactButtonRef = useRef(null);
  useEffect(() => () => clearTimeout(pickerCloseTimer.current), []);

  const hoverOpenPicker = useCallback((e) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(pickerCloseTimer.current);
    setPicker((state) => (state.open ? state : { open: true, pinned: false, focus: false }));
  }, []);
  const hoverClosePicker = useCallback((e) => {
    if (e.pointerType !== "mouse") return;
    pickerCloseTimer.current = setTimeout(
      () => setPicker((state) => (state.pinned ? state : { open: false, pinned: false, focus: false })),
      300
    );
  }, []);
  const closePicker = useCallback((returnFocus) => {
    clearTimeout(pickerCloseTimer.current);
    setPicker({ open: false, pinned: false, focus: false });
    if (returnFocus) reactButtonRef.current?.focus();
  }, []);

  // A press anywhere outside the open picker closes it.
  useEffect(() => {
    if (!picker.open) return undefined;
    const onPointerDown = (e) => {
      if (!anchorRef.current?.contains(e.target)) closePicker(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [picker.open, closePicker]);

  const myReaction = comment.myReaction || null;
  const myReactionLabel = myReaction
    ? REACTION_LABEL[myReaction] || myReaction.charAt(0).toUpperCase() + myReaction.slice(1)
    : null;
  const replies = comment.replies || [];
  const hasReplies = replies.length > 0;

  const requireAuth = () => {
    if (hasAuthSession) return true;
    onRequireAuth && onRequireAuth();
    return false;
  };

  const react = (name) => {
    if (!requireAuth()) return;
    onReact && onReact(comment, name);
    closePicker(true);
  };

  const toggleReactPicker = (e) => {
    if (!requireAuth()) return;
    clearTimeout(pickerCloseTimer.current);
    // detail 0 = keyboard: move focus into the row so it can be used right away.
    const focus = e.detail === 0;
    setPicker((state) => (state.open && state.pinned ? { open: false, pinned: false, focus: false } : { open: true, pinned: true, focus }));
  };

  const startReply = () => {
    if (!requireAuth()) return;
    // A comment with an open-able thread replies through the composer at the
    // thread's end; leaf comments get the inline composer. Either way the
    // composer only exists while `replying` — hidden by default, opened
    // (and autofocused, since it mounts fresh) by the Reply click.
    if (hasReplies) {
      setShowReplies(true);
      setReplying((v) => !(v && showReplies));
    } else {
      setReplying((v) => !v);
    }
  };

  return (
    <article className={`bond-comments__item ${nested ? "bond-comments__item--nested" : ""}`}>
      <div className="bond-comments__item-row">
        {authorWrapper(
          <Avatar
            name={comment.author?.name}
            src={comment.author?.pictureUrl}
            size={nested ? "sm" : "md"}
            onClick={() => onAuthorClick && onAuthorClick(comment)}
          />,
          comment
        )}

        <div className="bond-comments__item-body">
          <div className="bond-comments__bubble">
            {authorWrapper(
              <span className="bond-comments__author" onClick={() => onAuthorClick && onAuthorClick(comment)}>
                {comment.author?.name}
              </span>,
              comment
            )}
            {comment.author?.verified && <VerifiedBadge />}
            <time className="bond-comments__time">{comment.createdAt}</time>
            <p className="bond-comments__message">{comment.message}</p>
          </div>

          <ReactionSummary counts={comment.reactionCounts} myReaction={myReaction} />

          <div className="bond-comments__actions">
            <div
              ref={anchorRef}
              className="bond-comments__reaction-anchor"
              onPointerEnter={hoverOpenPicker}
              onPointerLeave={hoverClosePicker}
            >
              <button
                ref={reactButtonRef}
                type="button"
                className={`bond-comments__action-btn bond-comments__react-btn ${myReaction ? "bond-comments__action-btn--active" : ""}`}
                aria-haspopup="true"
                aria-expanded={picker.open}
                aria-label={myReaction ? `Your reaction: ${myReactionLabel}. Change reaction` : "React"}
                onClick={toggleReactPicker}
              >
                {myReaction ? (
                  <span className="bond-comments__own-reaction-emoji" aria-hidden="true">{REACTION_EMOJI[myReaction]}</span>
                ) : (
                  <SmileIcon />
                )}
                {myReaction ? myReactionLabel : "React"}
              </button>
              {picker.open && (
                <ReactionPicker
                  current={myReaction}
                  onPick={react}
                  onClose={() => closePicker(true)}
                  focusOnOpen={picker.focus}
                />
              )}
            </div>

            <button type="button" className="bond-comments__action-btn" onClick={startReply}>
              Reply
            </button>

            {hasReplies && (
              <button
                type="button"
                className="bond-comments__action-btn bond-comments__action-btn--muted"
                onClick={() => setShowReplies((v) => !v)}
              >
                {`${replies.length} ${repliesLabel(replies.length)}`}
                <ChevronIcon flipped={showReplies} />
              </button>
            )}
          </div>

          {replying && !hasReplies && (
            <ReplyComposer
              renderAddon={renderComposerAddon}
              onCancel={() => setReplying(false)}
              onSubmit={async (text) => {
                if (onSubmitReply && (await onSubmitReply(comment, text)) === false) return false;
                setReplying(false);
                setShowReplies(true);
              }}
            />
          )}
        </div>
      </div>

      {showReplies && hasReplies && (
        <>
          <div className="bond-comments__thread">
            {replies.map((reply) => (
              <CommentNode
                key={reply.id}
                comment={reply}
                nested
                hasAuthSession={hasAuthSession}
                onRequireAuth={onRequireAuth}
                onReact={onReact}
                onAuthorClick={onAuthorClick}
                onSubmitReply={onSubmitReply}
                currentUserAvatarUrl={currentUserAvatarUrl}
                authorWrapper={authorWrapper}
                repliesLabel={repliesLabel}
                renderComposerAddon={renderComposerAddon}
              />
            ))}

            {replying && hasAuthSession && (
              <div className="bond-comments__thread-composer">
                <Avatar name="You" src={currentUserAvatarUrl} size="sm" />
                <ReplyComposer
                  renderAddon={renderComposerAddon}
                  placeholder="Add a reply…"
                  onCancel={() => setReplying(false)}
                  onSubmit={async (text) => {
                    if (onSubmitReply && (await onSubmitReply(comment, text)) === false) return false;
                    setReplying(false);
                  }}
                />
              </div>
            )}
          </div>

          <button
            type="button"
            className="bond-comments__action-btn bond-comments__action-btn--muted bond-comments__hide-replies"
            onClick={() => setShowReplies(false)}
          >
            Hide replies
            <ChevronIcon flipped />
          </button>
        </>
      )}
    </article>
  );
}

/**
 * Recursive comment list — this is the piece meant to be embedded inside an
 * existing card (PostCard's comments.listSlot, a gallery/video card, etc.),
 * not a standalone section. For a full standalone block with its own header,
 * sort control, and top-level composer, see CommentsSection.
 */
export default function CommentsList({
  comments = [],
  hasAuthSession = true,
  onRequireAuth,
  onReact,
  onAuthorClick,
  onSubmitReply,
  currentUserAvatarUrl,
  // Host-injected wrapper around each comment's avatar/name — receives
  // (children, comment). Identity by default (e.g. wrap in a hover profile
  // card in the host app).
  authorWrapper,
  initialVisibleCount = 1,
  loadMoreStep = 10,
  loadMoreLabel = "View more comments",
  repliesLabel,
  // Host-supplied control shown inside each reply field — receives
  // ({ inputRef, value, onChange }). Used for an emoji button.
  renderComposerAddon,
  className = "",
  // Optional header (title + total count + sort control), off by default so
  // existing embedded usages (PostCard's comments.listSlot, etc.) are
  // unaffected. Pass `title` to turn it on.
  title,
  totalCount,
  sortable = false,
  sortValue = "recent",
  onSortChange,
}) {
  const [visibleCount, setVisibleCount] = useState(Math.min(initialVisibleCount, comments.length) || comments.length);

  useEffect(() => {
    setVisibleCount((prev) => Math.min(Math.max(prev, Math.min(initialVisibleCount, comments.length)), Math.max(comments.length, 1)));
  }, [comments.length, initialVisibleCount]);

  const visible = comments.slice(0, visibleCount);
  const hasMore = visibleCount < comments.length;

  return (
    <div className={`bond-comments-list ${className}`}>
      {title ? (
        <div className="bond-comments__header">
          <h3 className="bond-comments__header-title">
            {title} <span className="bond-comments__header-count">({totalCount ?? comments.length})</span>
          </h3>
          {sortable ? (
            <label className="bond-comments__sort">
              <span className="bond-comments__sr-only">Sort comments</span>
              <select value={sortValue} onChange={(e) => onSortChange && onSortChange(e.target.value)}>
                <option value="recent">Most recent</option>
                <option value="top">Most popular</option>
              </select>
              <ChevronDownIcon />
            </label>
          ) : null}
        </div>
      ) : null}
      {visible.map((comment) => (
        <CommentNode
          key={comment.id}
          comment={comment}
          hasAuthSession={hasAuthSession}
          onRequireAuth={onRequireAuth}
          onReact={onReact}
          onAuthorClick={onAuthorClick}
          onSubmitReply={onSubmitReply}
          currentUserAvatarUrl={currentUserAvatarUrl}
          {...(authorWrapper ? { authorWrapper } : {})}
          repliesLabel={repliesLabel}
          renderComposerAddon={renderComposerAddon}
        />
      ))}
      {hasMore && (
        <button
          type="button"
          className="bond-comments__load-more"
          onClick={() => setVisibleCount((c) => (comments.length - c <= loadMoreStep ? comments.length : c + loadMoreStep))}
        >
          {loadMoreLabel}
        </button>
      )}
    </div>
  );
}
