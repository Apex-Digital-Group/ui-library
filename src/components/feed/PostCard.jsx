import React, { useEffect, useRef, useState } from "react";
import { Heart, MessageCircle, Send, Bookmark, MoreHorizontal, Lock } from "lucide-react";
import "./PostCard.css";

// The platform reactions, 1:1 with the host.
import ReactionStack, { REACTION_DISPLAY_ORDER, REACTION_EMOJI, REACTION_LABEL, REACTION_ORDER } from "./ReactionStack";

/**
 * base44 PostCard — Instagram-style feed card matching base44's Feed page:
 * solid card, square media, icon-only action row (heart/comment/send/bookmark),
 * "Liked by … and N others", inline caption, "View all N comments", borderless
 * add-comment. Presentational: all host logic arrives via callbacks/slots.
 *
 * Self-contained styling (scoped CSS). Peer deps: react, lucide-react.
 */
export default function PostCard({
  author = {},
  timeText,
  caption,
  // CSS background for "colored text post" tiles (hex or gradient string,
  // e.g. "#f5576c" or "linear-gradient(...)"). When set, the caption renders
  // inside a full-width colored tile instead of the inline caption line.
  background,
  interests = [],
  onInterestClick,
  pinned = false,
  media = [],
  onOpenMedia,
  locked = {},
  liked = false,
  currentReaction = null,
  onToggleLike,
  onReact,
  likesText,
  reactionCounts = {},
  topReactorName,
  onOpenLikes,
  comments = {},
  share = {},
  shareSlot,
  saved = false,
  onToggleSave,
  menuItems = [],
  extraContent,
  onAuthorClick,
  onCardClick,
  className = "",
  currentUserAvatarUrl,
  // Host-injected wrapper around the author avatar/name (e.g. a hover
  // profile card). Identity by default so the component stays host-agnostic.
  authorWrapper = (children) => children,
  // Host-injected video renderer: (item, videoProps) => node. Lets the host
  // play an HLS rendition (hls.js) instead of a bare <video src>. Default is
  // the plain <video>, so hosts that pass nothing are unchanged.
  renderVideo = (item, videoProps) => <video src={item.url} {...videoProps} />,
}) {
  const [showPicker, setShowPicker] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mediaIndex, setMediaIndex] = useState(0);
  const menuRef = useRef(null);
  // Hover-intent: keep the reaction picker open while the pointer travels from
  // the like button up to the popup (there's a visual gap between them, so a
  // bare onMouseLeave would close it before the user can pick an emoji).
  const pickerHideTimer = useRef(null);
  useEffect(() => () => clearTimeout(pickerHideTimer.current), []);
  const openPicker = () => { clearTimeout(pickerHideTimer.current); if (onReact) setShowPicker(true); };
  const scheduleClosePicker = () => { pickerHideTimer.current = setTimeout(() => setShowPicker(false), 280); };

  // Aggregated reactions across all users: the distinct emoji actually used
  // (👍❤️😂…), most-used first, shown as a stack next to the total count — so a
  // post reacted to with a mix of types shows that mix, not just "N likes".
  // Ties (and the summary's left-to-right order generally) follow the same
  // REACTION_ORDER as the picker, so both stay visually consistent.
  const reactionEntries = Object.entries(reactionCounts || {}).filter(([name, c]) => c > 0 && REACTION_EMOJI[name]);
  const reactionTotal = reactionEntries.reduce((sum, [, c]) => sum + c, 0);
  const orderIndex = (name) => REACTION_DISPLAY_ORDER.indexOf(name);
  let topReactionNames = [...reactionEntries]
    .sort((a, b) => (b[1] - a[1]) || (orderIndex(a[0]) - orderIndex(b[0])))
    .slice(0, 3)
    .map(([name]) => name);
  // Your own reaction should always be represented in the stack, even if it
  // didn't make the top 3 by raw count.
  if (currentReaction && REACTION_EMOJI[currentReaction] && !topReactionNames.includes(currentReaction)) {
    topReactionNames = [currentReaction, ...topReactionNames].slice(0, 3);
  }

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onDoc = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false); };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [menuOpen]);

  const isGallery = media.length > 1;
  const item = media[isGallery ? mediaIndex : 0] || media[0];
  const stop = (e) => e.stopPropagation();

  const commentInputRef = useRef(null);
  const pickReaction = (name) => { onReact ? onReact(name) : onToggleLike && onToggleLike(); setShowPicker(false); };
  const submit = (e) => { e.preventDefault(); if ((comments.value || "").trim()) comments.onSubmit && comments.onSubmit(); };

  // "Name and N others" when a sample reactor is known, else a bare count.
  const reactionText = topReactorName
    ? reactionTotal > 1
      ? `${topReactorName} and ${reactionTotal - 1} other${reactionTotal - 1 > 1 ? "s" : ""}`
      : topReactorName
    : `${reactionTotal} reaction${reactionTotal > 1 ? "s" : ""}`;

  // The reaction summary always sits directly above the action bar. With
  // media, that pair sits right under it (Instagram convention); text-only
  // posts have nothing to sit under, so the pair stays below the caption
  // instead, just before "View all N comments".
  const reactionSummary = topReactionNames.length > 0 ? (
    <div className="bond-post-card__likes">
      <button type="button" className="bond-post-card__likes-btn bond-post-card__likes-btn--reactions" onClick={(e) => { stop(e); onOpenLikes && onOpenLikes(); }}>
        <ReactionStack names={topReactionNames} max={topReactionNames.length} />
        <span className="bond-post-card__react-count">{reactionText}</span>
      </button>
      {comments.count > 0 ? <span className="bond-post-card__likes-comment-count">{comments.count} comments</span> : null}
    </div>
  ) : likesText ? (
    <div className="bond-post-card__likes">
      <button type="button" className="bond-post-card__likes-btn" onClick={(e) => { stop(e); onOpenLikes && onOpenLikes(); }}>
        {likesText}
      </button>
      {comments.count > 0 ? <span className="bond-post-card__likes-comment-count">{comments.count} comments</span> : null}
    </div>
  ) : null;

  const interestsBlock = interests.length > 0 ? (
    <div className="bond-post-card__interests">
      {interests.map((it) => (
        <span key={it.id} className="bond-post-card__interest"
          onClick={(e) => { stop(e); onInterestClick && onInterestClick(it, e); }}>
          {it.name}
        </span>
      ))}
    </div>
  ) : null;

  const likeLabel = currentReaction ? REACTION_LABEL[currentReaction] || currentReaction.charAt(0).toUpperCase() + currentReaction.slice(1) : "Like";
  const actionColumnCount = 3 + (onToggleSave ? 1 : 0);

  const actionsRow = (
    <div className="bond-post-card__actions-row" style={{ gridTemplateColumns: `repeat(${actionColumnCount}, 1fr)` }}>
      <div
        style={{ position: "relative", width: "100%", height: "100%" }}
        onMouseEnter={openPicker}
        onMouseLeave={scheduleClosePicker}
      >
        <button
          type="button"
          aria-label="Like"
          className={`bond-post-card__action-pill ${liked || currentReaction ? "bond-post-card__action-pill--active" : ""} ${currentReaction ? "bond-post-card__action-pill--reacted" : ""}`}
          style={{ width: "100%", height: "100%" }}
          onClick={(e) => { stop(e); onToggleLike ? onToggleLike() : pickReaction("like"); }}
        >
          {currentReaction && currentReaction !== "like" ? (
            <span style={{ fontSize: 16, lineHeight: 1 }}>{REACTION_EMOJI[currentReaction]}</span>
          ) : (
            <Heart size={16} />
          )}
          <span>{likeLabel}</span>
        </button>
        {showPicker && onReact ? (
          <div className="bond-post-card__picker" onClick={stop}>
            {REACTION_ORDER.map((name) => (
              <button key={name} type="button" title={name} aria-label={`React with ${REACTION_LABEL[name]}`}
                aria-pressed={currentReaction === name} className="bond-post-card__picker-btn"
                onClick={(e) => { stop(e); pickReaction(name); }}>
                {REACTION_EMOJI[name]}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <button type="button" aria-label="Comment" className="bond-post-card__action-pill"
        onClick={(e) => { stop(e); comments.onToggle && comments.onToggle(); }}>
        <MessageCircle size={16} />
        <span>Comment</span>
      </button>

      {shareSlot ? (
        <span className="bond-post-card__action-pill-slot">{shareSlot}</span>
      ) : (
        <button type="button" aria-label="Share" className="bond-post-card__action-pill"
          onClick={(e) => { stop(e); share.onShare && share.onShare(e); }}>
          <Send size={16} />
          <span>Share</span>
        </button>
      )}

      {onToggleSave ? (
        <button type="button" aria-label="Save"
          className={`bond-post-card__action-pill ${saved ? "bond-post-card__action-pill--saved" : ""}`}
          onClick={(e) => { stop(e); onToggleSave(); }}>
          <Bookmark size={16} />
          <span>{saved ? "Saved" : "Bookmark"}</span>
        </button>
      ) : null}
    </div>
  );

  return (
    <article className={`bond-post-card ${className}`} onClick={onCardClick}>
      {/* Header */}
      <div className="bond-post-card__header">
        <div className="bond-post-card__author">
          {author.picture ? (
            authorWrapper(
              <img className="bond-post-card__avatar" src={author.picture} alt={author.name || "user"}
                onClick={(e) => { stop(e); onAuthorClick && onAuthorClick(e); }} />
            )
          ) : null}
          <div className="bond-post-card__name-row">
            {authorWrapper(
              <span className="bond-post-card__name" onClick={(e) => { stop(e); onAuthorClick && onAuthorClick(e); }}>
                {author.name}
              </span>
            )}
            {author.verified ? (
              <svg className="bond-post-card__verified" viewBox="0 0 24 24" fill="currentColor" aria-label="verified">
                <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
              </svg>
            ) : null}
            {author.feeling ? <span className="bond-post-card__feeling">is feeling {author.feeling}</span> : null}
            {timeText ? <span className="bond-post-card__time">• {timeText}</span> : null}
          </div>
        </div>

        {menuItems.length > 0 ? (
          <div className="bond-post-card__menu" ref={menuRef}>
            <button type="button" className="bond-post-card__icon-btn" aria-label="Post menu"
              onClick={(e) => { stop(e); setMenuOpen((v) => !v); }}>
              <MoreHorizontal size={20} />
            </button>
            {menuOpen ? (
              <div className="bond-post-card__menu-list" onClick={stop}>
                {menuItems.map((m) => (
                  <button key={m.key} type="button" className="bond-post-card__menu-item"
                    onClick={(e) => { stop(e); setMenuOpen(false); m.onClick && m.onClick(e); }}>
                    {m.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {pinned ? <div className="bond-post-card__pinned">📌 Pinned</div> : null}

      {/* Host-rendered exotic blocks (shared content, age-gate) */}
      {extraContent}

      {/* Colored text post — the caption IS the visual, rendered as a full-width
          tile in the media slot. Media wins if both are somehow present. */}
      {background && !item ? (
        <div className="bond-post-card__color-tile" style={{ background }} onClick={stop}>
          <span>{caption}</span>
        </div>
      ) : null}

      {/* Media (square) */}
      {item ? (
        <div className={`bond-post-card__media ${locked.isLocked ? "bond-post-card__media--blur" : ""}`}>
          {item.type === "video" ? (
            renderVideo(item, {
              autoPlay: true, muted: true, loop: true, playsInline: true,
              onClick: (e) => { stop(e); onOpenMedia && onOpenMedia(isGallery ? mediaIndex : 0); },
            })
          ) : (
            <img src={item.url} alt="post media"
              onClick={(e) => { stop(e); onOpenMedia && onOpenMedia(isGallery ? mediaIndex : 0); }} />
          )}

          {locked.isLocked ? (
            <div className="bond-post-card__locked" onClick={(e) => { stop(e); locked.onUnlock && locked.onUnlock(); }}>
              <div className="bond-post-card__lock-icon"><Lock size={32} /></div>
              <span className="bond-post-card__lock-title">Premium Content</span>
              <span className="bond-post-card__lock-sub">Tap to unlock{locked.priceText ? ` • ${locked.priceText}` : ""}</span>
            </div>
          ) : null}

          {isGallery && !locked.isLocked ? (
            <div className="bond-post-card__dots">
              {media.map((_, i) => (
                <button key={i} type="button" aria-label={`Media ${i + 1}`}
                  className={`bond-post-card__dot ${i === mediaIndex ? "bond-post-card__dot--active" : ""}`}
                  onClick={(e) => { stop(e); setMediaIndex(i); }} />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Body */}
      <div className="bond-post-card__body" onClick={stop}>
        {item ? (
          <>
            {interestsBlock}
            {reactionSummary}
            {actionsRow}
          </>
        ) : null}

        {!item ? interestsBlock : null}

        {caption && !(background && !item) ? (
          <div className="bond-post-card__caption">
            {author.name ? <span className="bond-post-card__strong">{author.name} </span> : null}
            <span>{caption}</span>
          </div>
        ) : null}

        {!item ? (
          <>
            {reactionSummary}
            {actionsRow}
          </>
        ) : null}

        {comments.count > 0 || comments.visible ? (
          <button type="button" className="bond-post-card__comments-link"
            onClick={(e) => { stop(e); comments.onToggle && comments.onToggle(); }}>
            {comments.visible ? "Hide comments" : `View all ${comments.count || 0} comments`}
          </button>
        ) : null}

        {comments.visible ? <div className="bond-post-card__comments-list">{comments.listSlot}</div> : null}

        {comments.canComment ? (
          <form className="bond-post-card__comment-form" onSubmit={submit}>
            <span className="bond-post-card__comment-avatar">
              {currentUserAvatarUrl ? <img src={currentUserAvatarUrl} alt="" /> : null}
            </span>
            <input ref={commentInputRef} type="text" className="bond-post-card__comment-input" placeholder="Add a comment..."
              value={comments.value || ""} onChange={(e) => comments.onChange && comments.onChange(e.target.value)} />
            {/* Host-supplied control inside the field (e.g. an emoji button). */}
            {comments.renderInputAddon
              ? comments.renderInputAddon({
                  inputRef: commentInputRef,
                  value: comments.value || "",
                  onChange: (next) => comments.onChange && comments.onChange(next),
                })
              : null}
            <button type="submit" className="bond-post-card__comment-post" disabled={!(comments.value || "").trim()}>Post</button>
          </form>
        ) : null}
      </div>
    </article>
  );
}

export { PostCard };
