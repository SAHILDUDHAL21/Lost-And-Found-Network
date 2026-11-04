import { memo, useCallback, useEffect, useRef, useState } from 'react'
import Header from '../../components/Header'
import {
  fetchItems,
  createItem,
  updateItem,
  deleteItem,
  submitClaim,
  updateClaimStatus,
  deleteClaim,
  postComment,
  deleteComment,
  fetchScammers,
  createScammer
} from '../../api/apiService'
import { isRecordOwner, isSuperAdmin } from '../../utils/ownership'
import { downscaleImageFile } from '../../utils/image'
import './HomePage.css'

const DEFAULT_AVATAR = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><circle cx='50' cy='50' r='50' fill='%23222831'/><circle cx='50' cy='40' r='20' fill='%23EBE2CC'/><path d='M20,85 C20,65 35,60 50,60 C65,60 80,65 80,85 Z' fill='%23EBE2CC'/></svg>"
const DEFAULT_ITEM_IMAGE = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 300'><rect width='400' height='300' fill='%23EBE2CC'/><rect x='40' y='40' width='320' height='220' rx='16' fill='%23DED6C1' stroke='%23222831' stroke-width='4'/><path d='M100 180 L160 120 L220 170 L280 110 L340 180 Z' fill='%23B7B09E'/><circle cx='130' cy='90' r='25' fill='%23EBE2CC'/></svg>"

/**
 * Memoized post card. Previously HomePage was ONE giant component, so every
 * keystroke in any comment/claim field re-rendered the entire feed. Handlers are
 * stable callbacks and per-card values are primitives, so typing only re-renders
 * the card being edited.
 */
const PostCard = memo(function PostCard({
  post,
  user,
  isPostOwner,
  isActiveClaimPost,
  claimNote,
  claimantName,
  commentValue,
  onOpenEdit,
  onDeleteItem,
  onToggleClaimForm,
  onSubmitClaim,
  onCancelClaim,
  onClaimNoteChange,
  onClaimantNameChange,
  onUpdateClaimStatus,
  onDeleteClaim,
  onAddComment,
  onDeleteComment,
  onCommentInputChange,
  onCommentInputFocus
}) {
  const isAdmin = isSuperAdmin(user)
  const finderName = post.finderName || post.finder?.name || 'Honest Finder'
  const finderAvatar = post.finderAvatar || post.finder?.avatar || DEFAULT_AVATAR
  const claimsList = post.claims || []
  const commentsList = post.comments || []
  const verifiedClaim = claimsList.find((c) => c.status === 'VERIFIED_OWNER' || c.status === 'VERIFIED')

  return (
    <article className="insta-card torn-paper-wrapper tape-top">
      <div className="insta-card-inner torn-paper diary-page">

        {/* LEFT SIDE: Found Media & Info */}
        <div className="card-left-column">
          <header className="card-author-header">
            <img className="author-avatar" src={finderAvatar} alt={finderName} />
            <div className="author-meta">
              <div className="author-row">
                <span className="author-name hand">{finderName}</span>
                {verifiedClaim ? (
                  <span className="post-badge stamp stamp-green">
                    REUNITED WITH OWNER
                  </span>
                ) : (
                  <span className="post-badge stamp stamp-found">
                    FOUND
                  </span>
                )}
              </div>
              <span className="post-location">Location: {post.location} • {post.timeAgo || 'Recently'}</span>
            </div>

            {/* Item Edit/Delete Action Controls */}
            {(isPostOwner || isAdmin) && (
              <div className="item-crud-actions">
                {isPostOwner && (
                  <button
                    className="crud-btn"
                    onClick={() => onOpenEdit(post)}
                    title="Edit your item details in database"
                  >
                    Edit
                  </button>
                )}
                <button
                  className="crud-btn crud-btn-danger"
                  onClick={() => onDeleteItem(post)}
                  title={isPostOwner ? 'Delete your Found Item from database' : 'Super admin: delete this item'}
                >
                  Delete
                </button>
              </div>
            )}
          </header>

          <div className="card-image-wrapper">
            <img className="card-image" src={post.image || DEFAULT_ITEM_IMAGE} alt={post.title} />
          </div>

          <div className="card-body">
            <h2 className="card-title">{post.title}</h2>
            <p className="card-description">{post.description}</p>

            <div className="card-actions">
              <button
                className="claim-action-btn"
                onClick={() => onToggleClaimForm(post.id)}
              >
                Claim Ownership
              </button>
            </div>

            {/* Claim Form Dropdown */}
            {isActiveClaimPost && (
              <form className="claim-form" onSubmit={(e) => onSubmitClaim(post.id, e)}>
                <h4>Submit Ownership Proof / Claim</h4>
                <div className="form-group">
                  <input
                    className="form-input"
                    type="text"
                    placeholder="Your Name / Handle"
                    value={claimantName}
                    onChange={(e) => onClaimantNameChange(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <textarea
                    className="form-input claim-textarea"
                    placeholder="Describe unique identifying marks, contents, serial numbers, or proof of ownership..."
                    value={claimNote}
                    onChange={(e) => onClaimNoteChange(e.target.value)}
                    rows={3}
                    required
                  />
                </div>
                <div className="claim-form-actions">
                  <button className="primary-button" type="submit">
                    Submit Public Claim Proof
                  </button>
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={onCancelClaim}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* RIGHT SIDE: Public Ownership List (Top) & Comments Feed (Bottom) */}
        <div className="card-right-column">

          {/* SECTION 1: PUBLIC OWNERSHIP CLAIMS LIST */}
          <div className="ownership-claims-section">
            <div className="section-header-row">
              <h3>Public Ownership Claims</h3>
              <span className="claims-count-badge">{claimsList.length} Claim{claimsList.length !== 1 ? 's' : ''}</span>
            </div>

            {claimsList.length === 0 ? (
              <div className="claims-empty-state">
                <p className="hand">No ownership claims filed yet&hellip;</p>
                <button
                  className="text-link-btn"
                  onClick={() => onToggleClaimForm(post.id)}
                >
                  Be the first to claim ownership &rarr;
                </button>
              </div>
            ) : (
              <div className="claims-list">
                {claimsList.map((claim) => {
                  // Ownership = same account email; exact name match for legacy rows
                  const isClaimOwner = isRecordOwner(user, claim.user, claim.userEmail)
                  const isVerifiedOwner = claim.status === 'VERIFIED_OWNER' || claim.status === 'VERIFIED'

                  return (
                    <div key={claim.id} className={isVerifiedOwner ? "claim-item is-verified-owner" : "claim-item"}>
                      <div className="claim-header">
                        <img className="claim-avatar" src={claim.avatar || DEFAULT_AVATAR} alt={claim.user} />
                        <div className="claim-user-meta">
                          <strong>{claim.user}</strong>
                          <span className="claim-time">{claim.time}</span>
                        </div>

                        {isVerifiedOwner ? (
                          <span className="badge-verified-owner">VERIFIED ORIGINAL OWNER</span>
                        ) : (
                          <span className="claim-status-tag">{claim.status || 'Claimant'}</span>
                        )}

                        {/* Delete Claim (claim author or super admin) */}
                        {(isClaimOwner || isAdmin) && (
                          <button
                            className="crud-btn crud-btn-danger"
                            onClick={() => onDeleteClaim(claim.user, claim.userEmail, claim.id)}
                            title={isClaimOwner ? 'Delete your claim from database' : 'Super admin: delete this claim'}
                            style={{ padding: '2px 8px', fontSize: '0.75rem' }}
                          >
                            Delete
                          </button>
                        )}
                      </div>

                      <p className="claim-note hand">{claim.note}</p>

                      {/* Claim Status Update Controls (post owner or super admin) */}
                      {(isPostOwner || isAdmin) && (
                        <div className="claim-status-actions">
                          <button
                            className="status-chip-btn status-chip-accept"
                            onClick={() => onUpdateClaimStatus(post, claim.id, 'VERIFIED_OWNER')}
                            title="Accept & confirm this claimant as the legitimate Original Owner"
                          >
                            Accept as Original Owner
                          </button>
                          <button
                            className="status-chip-btn"
                            onClick={() => onUpdateClaimStatus(post, claim.id, 'UNDER_REVIEW')}
                            title="Mark under review"
                          >
                            Review
                          </button>
                          <button
                            className="status-chip-btn"
                            onClick={() => onUpdateClaimStatus(post, claim.id, 'REJECTED')}
                            title="Reject false claim and automatically flag user on Scammer Leaderboard"
                            style={{ color: '#c62828' }}
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* SEPARATOR */}
          <div className="column-divider" />

          {/* SECTION 2: COMMENTS SECTION */}
          <div className="comments-section">
            <div className="section-header-row">
              <h3>Community Discussion</h3>
              <span className="comments-count">{commentsList.length} Comment{commentsList.length !== 1 ? 's' : ''}</span>
            </div>

            <div className="comments-list">
              {commentsList.length === 0 ? (
                <p className="no-comments hand">No comments yet. Help reconnect this item!</p>
              ) : (
                commentsList.map((comment) => {
                  const isCommentOwner = isRecordOwner(user, comment.user, comment.userEmail)
                  return (
                    <div key={comment.id} className="comment-item">
                      <img className="comment-avatar" src={comment.avatar || DEFAULT_AVATAR} alt={comment.user} />
                      <div className="comment-content">
                        <div className="comment-user-row">
                          <span className="comment-username">{comment.user}</span>
                          <span className="comment-time">{comment.time}</span>

                      {/* Delete Comment (comment author or super admin) */}
                      {(isCommentOwner || isAdmin) && (
                            <button
                              className="crud-btn crud-btn-danger"
                              onClick={() => onDeleteComment(comment.user, comment.userEmail, comment.id)}
                              title="Delete your comment from database"
                              style={{ marginLeft: 'auto', padding: '2px 8px', fontSize: '0.75rem' }}
                            >
                              Delete
                            </button>
                          )}
                        </div>
                        <p className="comment-text hand">{comment.text}</p>
                      </div>
                    </div>
                  )
                })
              )}
            </div>

            {/* ADD COMMENT INPUT BOX */}
            <form className="add-comment-form" onSubmit={(e) => onAddComment(post.id, e)}>
              <input
                className="form-input comment-input"
                type="text"
                placeholder={user ? "Add a comment..." : "Login required to comment..."}
                value={commentValue}
                onFocus={() => onCommentInputFocus()}
                onChange={(e) => onCommentInputChange(post.id, e.target.value)}
              />
              <button
                className="primary-button post-comment-btn"
                type="submit"
                onClick={(e) => {
                  if (!user) {
                    e.preventDefault()
                    onCommentInputFocus()
                  }
                }}
              >
                Post
              </button>
            </form>
          </div>

        </div>

      </div>
    </article>
  )
})

function HomePage({ user, onLogout }) {
  // Pure Database State (Initializes empty, populated 100% from PostgreSQL database)
  const [posts, setPosts] = useState([])
  const [scammers, setScammers] = useState([])
  const [loading, setLoading] = useState(true)

  // Active claim form & comment inputs
  const [activeClaimPostId, setActiveClaimPostId] = useState(null)
  const [claimNote, setClaimNote] = useState('')
  const [claimantName, setClaimantName] = useState('')
  const [commentInputs, setCommentInputs] = useState({})

  // Authentication prompt modal state
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [authActionReason, setAuthActionReason] = useState('')

  // New Post Modal State
  const [showNewPostModal, setShowNewPostModal] = useState(false)
  const [newPostTitle, setNewPostTitle] = useState('')
  const [newPostLocation, setNewPostLocation] = useState('')
  const [newPostDesc, setNewPostDesc] = useState('')
  const [newPostImage, setNewPostImage] = useState('')
  const [imageError, setImageError] = useState('')

  // Edit Item Modal State
  const [editingPost, setEditingPost] = useState(null)
  const [editTitle, setEditTitle] = useState('')
  const [editLocation, setEditLocation] = useState('')
  const [editDesc, setEditDesc] = useState('')
  const [editImage, setEditImage] = useState('')
  const [editImageError, setEditImageError] = useState('')

  // Flag Scammer Modal State
  const [showScammerModal, setShowScammerModal] = useState(false)
  const [scammerName, setScammerName] = useState('')
  const [scammerHandle, setScammerHandle] = useState('')
  const [scammerReason, setScammerReason] = useState('')
  const [scammerCount, setScammerCount] = useState(1)

  // Mobile Drawer State
  const [showDrawer, setShowDrawer] = useState(false)

  // Refs mirror fast-changing form state so callbacks can read the latest value
  // without being recreated on every keystroke (keeps all other cards memoized).
  const claimNoteRef = useRef('')
  const claimantNameRef = useRef('')
  const commentInputsRef = useRef({})

  // Current logged-in user's email (ownership is matched by email, not by name)
  const userEmail = user?.email || ''
  const userName = user?.fullName || user?.name || user?.email || ''
  const posterHandle = `@${(user?.fullName || user?.name || 'finder').toLowerCase().replace(/\s+/g, '')}`

  const isAdmin = isSuperAdmin(user)

  // An item/claim/comment belongs to this user only when the account email
  // matches, falling back to an EXACT name match for legacy rows without email.
  const isOwner = useCallback(
    (ownerName, ownerEmail) => isRecordOwner(user, ownerName, ownerEmail),
    [user]
  )

  // Moderation permission = owner OR super admin. Mirrors the server-side
  // requireOwnershipOrSuperAdmin guard used by the delete / claim-status
  // endpoints. Editing stays owner-only: the backend edit endpoint has no
  // admin bypass, so letting admins open the edit modal would just 403.
  const canModerate = useCallback(
    (ownerName, ownerEmail) => isAdmin || isOwner(ownerName, ownerEmail),
    [isAdmin, isOwner]
  )

  // Guard action for authenticated users
  const requireAuth = useCallback((reasonText, actionCallback) => {
    if (!user) {
      setAuthActionReason(reasonText)
      setShowAuthModal(true)
      return false
    }
    if (actionCallback) actionCallback()
    return true
  }, [user])

  // Ref-based user cache for handlers that must stay referentially stable
  const userRef = useRef(user)
  useEffect(() => {
    userRef.current = user
  }, [user])

  // Handle local image file upload for Found Item (downscaled client-side before
  // it ever reaches PostgreSQL, so the feed stays lightweight)
  const handleItemImageUpload = (setImage, setError) => async (e) => {
    const file = e.target.files[0]
    if (!file) return
    try {
      setImage(await downscaleImageFile(file))
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }

  const handleEditItemImageUpload = (e) => {
    handleItemImageUpload(setEditImage, setEditImageError)(e)
  }

  // Refresh items from Spring Boot REST API
  const refreshItemsFromApi = useCallback(async () => {
    const apiItems = await fetchItems()
    if (apiItems && Array.isArray(apiItems)) {
      setPosts(apiItems)
    }
  }, [])

  // Refresh scammers from Spring Boot REST API
  const refreshScammersFromApi = useCallback(async () => {
    const apiScammers = await fetchScammers()
    if (apiScammers && Array.isArray(apiScammers)) {
      setScammers(apiScammers)
    }
  }, [])

  // Load 100% dynamic data from PostgreSQL database on mount.
  // Both fetches now run in PARALLEL instead of sequentially.
  useEffect(() => {
    let cancelled = false
    async function loadData() {
      setLoading(true)
      const [itemsResult, scammersResult] = await Promise.allSettled([
        fetchItems(),
        fetchScammers()
      ])
      if (cancelled) return
      if (itemsResult.status === 'fulfilled' && Array.isArray(itemsResult.value)) {
        setPosts(itemsResult.value)
      }
      if (scammersResult.status === 'fulfilled' && Array.isArray(scammersResult.value)) {
        setScammers(scammersResult.value)
      }
      setLoading(false)
    }
    loadData()
    return () => { cancelled = true }
  }, [])

  // ==========================================
  // ITEM DATABASE CRUD HANDLERS
  // ==========================================

  // CREATE FOUND ITEM (POST /api/items -> PostgreSQL)
  const handleCreatePost = async (e) => {
    e.preventDefault()
    if (!newPostTitle.trim() || !newPostDesc.trim()) return

    const newItemData = {
      type: 'FOUND',
      title: newPostTitle.trim(),
      description: newPostDesc.trim(),
      location: newPostLocation.trim() || 'Local Area',
      timeAgo: 'Just now',
      finderName: userName || 'Honest Finder',
      finderHandle: posterHandle,
      finderAvatar: user?.avatar || DEFAULT_AVATAR,
      finderEmail: userEmail, // lets the backend verify ownership
      image: newPostImage || DEFAULT_ITEM_IMAGE
    }

    const saved = await createItem(newItemData)
    if (saved && (saved.id || saved.title)) {
      // Server round-trip returns the post with id; splice it in instead of
      // re-downloading the entire feed.
      setPosts((prev) => [saved, ...prev])
      setShowNewPostModal(false)
      setNewPostTitle('')
      setNewPostLocation('')
      setNewPostDesc('')
      setNewPostImage('')
    } else {
      alert('Failed to save found item listing into PostgreSQL database. Please make sure the Spring Boot server is running on port 8080.')
    }
  }

  // OPEN EDIT ITEM MODAL (inline because it reads the clicked post)
  const handleOpenEditModal = useCallback((post) => {
    if (!isOwner(post.finderName, post.finderEmail)) {
      alert('Only the person who posted this found item can edit it.')
      return
    }
    setEditingPost(post)
    setEditTitle(post.title || '')
    setEditLocation(post.location || '')
    setEditDesc(post.description || '')
    setEditImage(post.image || '')
    setEditImageError('')
  }, [isOwner])

  // UPDATE ITEM (PUT /api/items/{id} -> PostgreSQL) — patches state in place
  const handleUpdateItemSubmit = async (e) => {
    e.preventDefault()
    if (!editingPost) return

    const updatedData = {
      title: editTitle.trim(),
      description: editDesc.trim(),
      location: editLocation.trim(),
      image: editImage || editingPost.image
    }

    const saved = await updateItem(editingPost.id, updatedData)
    if (saved && saved.id) {
      setPosts((prev) => prev.map((p) => (p.id === saved.id
        ? { ...p, title: saved.title, description: saved.description, location: saved.location, image: saved.image }
        : p)))
    } else {
      await refreshItemsFromApi()
    }
    setEditingPost(null)
  }

  // DELETE ITEM (DELETE /api/items/{id} -> PostgreSQL) — removes from state
  const handleDeleteItem = useCallback(async (post) => {
    if (!requireAuth('delete a post')) return
    if (!canModerate(post.finderName, post.finderEmail)) {
      alert('Only the person who posted this found item (or a super admin) can delete it.')
      return
    }
    if (!window.confirm('Are you sure you want to delete your found item listing from the database?')) return

    const ok = await deleteItem(post.id)
    if (ok) {
      setPosts((prev) => prev.filter((p) => p.id !== post.id))
    } else {
      await refreshItemsFromApi()
    }
  }, [canModerate, requireAuth, refreshItemsFromApi])

  // ==========================================
  // CLAIM DATABASE CRUD HANDLERS
  // ==========================================

  // CREATE CLAIM — appends the saved claim to the post's local claim list
  const handleSubmitClaim = useCallback(async (postId, e) => {
    e.preventDefault()
    const me = userRef.current
    if (!requireAuth('claim ownership')) return

    const note = claimNoteRef.current.trim()
    const claimedBy = claimantNameRef.current.trim() || (me?.fullName || me?.name || me?.email || 'Claimant')
    if (!note) return

    const numItemId = (!isNaN(postId) && Number(postId) > 0) ? Number(postId) : postId

    const claimData = {
      itemId: numItemId,
      user: claimedBy,
      userEmail: me?.email || '', // lets the backend verify ownership
      avatar: me?.avatar || DEFAULT_AVATAR,
      time: 'Just now',
      status: 'PENDING_VERIFICATION',
      note
    }

    const saved = await submitClaim(claimData)
    if (saved && saved.id) {
      setPosts((prev) => prev.map((p) => (
        p.id === postId ? { ...p, claims: [saved, ...(p.claims || [])] } : p
      )))
    } else {
      await refreshItemsFromApi()
    }

    claimNoteRef.current = ''
    claimantNameRef.current = ''
    setClaimNote('')
    setClaimantName('')
    setActiveClaimPostId(null)
  }, [requireAuth, refreshItemsFromApi])

  // UPDATE CLAIM STATUS — the item's finder, or the super admin, may accept/reject
  const handleUpdateClaimStatus = useCallback(async (post, claimId, newStatus) => {
    const me = userRef.current
    if (!requireAuth('update claim status')) return
    const finderEmail = post.finderEmail || me?.email
    if (!canModerate(post.finderName, finderEmail)) {
      alert('Only the person who posted this found item (or a super admin) can select the original owner.')
      return
    }
    await updateClaimStatus(claimId, newStatus)
    await refreshItemsFromApi()
    if (newStatus === 'REJECTED') {
      await refreshScammersFromApi()
    }
  }, [canModerate, requireAuth, refreshItemsFromApi, refreshScammersFromApi])

  // DELETE CLAIM (DELETE /api/claims/{id} -> PostgreSQL) — removes locally
  const handleDeleteClaim = useCallback(async (claimUser, claimUserEmail, claimId) => {
    if (!requireAuth('delete a claim')) return
    if (!canModerate(claimUser, claimUserEmail)) {
      alert('Only the person who submitted this claim (or a super admin) can delete it.')
      return
    }
    const ok = await deleteClaim(claimId)
    if (ok) {
      setPosts((prev) => prev.map((p) => (
        p.claims ? { ...p, claims: p.claims.filter((c) => c.id !== claimId) } : p
      )))
    } else {
      await refreshItemsFromApi()
    }
  }, [canModerate, requireAuth, refreshItemsFromApi])

  // ==========================================
  // COMMENT DATABASE CRUD HANDLERS
  // ==========================================

  // CREATE COMMENT — appends the saved comment locally
  const handleAddComment = useCallback(async (postId, e) => {
    e.preventDefault()
    const me = userRef.current
    if (!requireAuth('comment')) return

    const text = (commentInputsRef.current[postId] || '').trim()
    if (!text) return

    const numItemId = (!isNaN(postId) && Number(postId) > 0) ? Number(postId) : postId

    const commentData = {
      itemId: numItemId,
      user: me?.fullName || me?.name || me?.email || 'Community Member',
      userEmail: me?.email || '', // lets the backend verify ownership
      avatar: me?.avatar || DEFAULT_AVATAR,
      time: 'Just now',
      text
    }

    const saved = await postComment(commentData)
    if (saved && saved.id) {
      setPosts((prev) => prev.map((p) => (
        p.id === postId ? { ...p, comments: [...(p.comments || []), saved] } : p
      )))
    } else {
      await refreshItemsFromApi()
    }

    setCommentInputs((prev) => {
      const next = { ...prev, [postId]: '' }
      commentInputsRef.current = next
      return next
    })
  }, [requireAuth, refreshItemsFromApi])

  // DELETE COMMENT — removes locally
  const handleDeleteComment = useCallback(async (commentUser, commentUserEmail, commentId) => {
    if (!requireAuth('delete a comment')) return
    if (!canModerate(commentUser, commentUserEmail)) {
      alert('Only the person who posted this comment (or a super admin) can delete it.')
      return
    }
    const ok = await deleteComment(commentId)
    if (ok) {
      setPosts((prev) => prev.map((p) => (
        p.comments ? { ...p, comments: p.comments.filter((c) => c.id !== commentId) } : p
      )))
    } else {
      await refreshItemsFromApi()
    }
  }, [canModerate, requireAuth, refreshItemsFromApi])

  // ==========================================
  // SCAMMER LEADERBOARD HANDLERS
  // ==========================================

  // CREATE SCAMMER PROFILE (POST /api/scammers -> PostgreSQL)
  const handleCreateScammer = async (e) => {
    e.preventDefault()
    if (!scammerName.trim() || !scammerReason.trim()) return

    const scammerData = {
      fullName: scammerName.trim(),
      username: scammerHandle.trim() || `@${scammerName.toLowerCase().replace(/\s+/g, '')}`,
      avatar: DEFAULT_AVATAR,
      failedClaimsCount: parseInt(scammerCount) || 1,
      reason: scammerReason.trim(),
      status: 'Flagged Scammer'
    }

    const saved = await createScammer(scammerData)
    if (saved && saved.id) {
      setScammers((prev) => [saved, ...prev])
    } else {
      await refreshScammersFromApi()
    }

    setShowScammerModal(false)
    setScammerName('')
    setScammerHandle('')
    setScammerReason('')
    setScammerCount(1)
  }

  // ==========================================
  // STABLE UI HANDLERS (memoization-friendly)
  // ==========================================

  const handleToggleClaimForm = useCallback((postId) => {
    if (!userRef.current) {
      requireAuth('claim ownership')
      return
    }
    // Pre-fill the claimant name with the logged-in user (kept editable)
    if (claimantNameRef.current === '') {
      const prefilled = userRef.current.fullName || userRef.current.name || ''
      claimantNameRef.current = prefilled
      setClaimantName(prefilled)
    }
    setActiveClaimPostId((prev) => (prev === postId ? null : postId))
  }, [requireAuth])

  const handleOpenNewPostModal = () => {
    if (!requireAuth('report an item')) return
    setShowNewPostModal(true)
  }

  const handleCancelClaim = useCallback(() => setActiveClaimPostId(null), [])

  // Ref-synced setters so onSubmitClaim reads the latest values
  const updateClaimNote = useCallback((value) => {
    claimNoteRef.current = value
    setClaimNote(value)
  }, [])

  const updateClaimantName = useCallback((value) => {
    claimantNameRef.current = value
    setClaimantName(value)
  }, [])

  const handleNewPostImageUpload = (e) => {
    handleItemImageUpload(setNewPostImage, setImageError)(e)
  }

  // Guests get the login prompt instead of silent no-ops
  const handleCommentInputFocus = useCallback(() => {
    if (!userRef.current) requireAuth('comment')
  }, [requireAuth])

  const handleCommentInputChange = useCallback((postId, value) => {
    if (!userRef.current) {
      requireAuth('comment')
      return
    }
    setCommentInputs((prev) => {
      const next = { ...prev, [postId]: value }
      commentInputsRef.current = next
      return next
    })
  }, [requireAuth])

  return (
    <div className="page-shell">
      <Header user={user} onLogout={onLogout} />

      <main className="feed-container">
        <div className="feed-two-column-layout">

          {/* MAIN/LEFT COLUMN: FOUND ITEMS FEED */}
          <section className="center-feed-column">
            {/* Top Control Bar */}
            <div className="feed-header">
              <div className="filter-tabs">
                <button className="tab-button is-active">
                  Found Items ({posts.length})
                </button>
                <button
                  className="mobile-drawer-trigger-btn"
                  onClick={() => setShowDrawer(true)}
                  type="button"
                >
                  Scammer Board ({scammers.length})
                </button>
              </div>

              <button
                className="primary-button create-post-btn"
                onClick={handleOpenNewPostModal}
              >
                + Report Found Item <span aria-hidden="true">-&gt;</span>
              </button>
            </div>

            {/* Posts Feed */}
            <div className="posts-list">
              {loading ? (
                <div className="torn-paper-wrapper">
                  <div className="torn-paper" style={{ textAlign: 'center', padding: '40px' }}>
                    <p style={{ fontSize: '1.15rem', color: 'var(--ink-soft)' }} className="hand">
                      Loading (Dam Kadha) ...
                    </p>
                  </div>
                </div>
              ) : posts.length === 0 ? (
                <div className="torn-paper-wrapper">
                  <div className="torn-paper" style={{ textAlign: 'center', padding: '40px' }}>
                    <h3>Database Ready</h3>
                    <p style={{ margin: '12px 0 20px', color: 'var(--ink-soft)' }}>
                      No found item listings reported in PostgreSQL database yet.
                    </p>
                    <button className="primary-button" onClick={handleOpenNewPostModal}>
                      + Report Found Item Now &rarr;
                    </button>
                  </div>
                </div>
              ) : (
                posts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    user={user}
                    isPostOwner={isOwner(post.finderName, post.finderEmail)}
                    isActiveClaimPost={activeClaimPostId === post.id}
                    // Form state is only passed to the card whose form is open,
                    // so typing in one card never re-renders the others.
                    claimNote={activeClaimPostId === post.id ? claimNote : ''}
                    claimantName={activeClaimPostId === post.id ? claimantName : ''}
                    commentValue={commentInputs[post.id] || ''}
                    onOpenEdit={handleOpenEditModal}
                    onDeleteItem={handleDeleteItem}
                    onToggleClaimForm={handleToggleClaimForm}
                    onSubmitClaim={handleSubmitClaim}
                    onCancelClaim={handleCancelClaim}
                    onClaimNoteChange={updateClaimNote}
                    onClaimantNameChange={updateClaimantName}
                    onUpdateClaimStatus={handleUpdateClaimStatus}
                    onDeleteClaim={handleDeleteClaim}
                    onAddComment={handleAddComment}
                    onDeleteComment={handleDeleteComment}
                    onCommentInputChange={handleCommentInputChange}
                    onCommentInputFocus={handleCommentInputFocus}
                  />
                ))
              )}
            </div>
          </section>

          {/* RIGHT COLUMN: SCAMMER LEADERBOARD PROFILE LIST (DESKTOP) */}
          <aside className="sidebar-column scammer-sidebar-column">
            <div className="torn-paper-wrapper tape-top">
              <div className="torn-paper scammer-sidebar-card">
                <div className="scammer-header" style={{ justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Scammer Leaderboard</h3>
                      <small style={{ color: 'var(--ink-muted)' }}>Flagged Profiles &amp; Fake Claimants</small>
                    </div>
                  </div>
                </div>

                <p style={{ fontSize: '0.82rem', color: 'var(--ink-soft)', margin: '12px 0 16px' }}>
                  Profiles publicly flagged for submitting false ownership claims without proof:
                </p>

                <div className="scammer-profile-list">
                  {scammers.length === 0 ? (
                    <p style={{ fontSize: '0.85rem', color: 'var(--ink-muted)', fontStyle: 'italic' }}>
                      No flagged scammer profiles in database yet.
                    </p>
                  ) : (
                    scammers.map((profile) => (
                      <div key={profile.id} className="scammer-profile-card sticky-note">
                        <img className="scammer-profile-avatar" src={profile.avatar || DEFAULT_AVATAR} alt={profile.fullName} />

                        <div className="scammer-profile-info">
                          <strong className="scammer-fullname">{profile.fullName}</strong>
                          <span className="scammer-username">{profile.username}</span>
                          <span className="badge-red">{profile.failedClaimsCount} Fake Claim{profile.failedClaimsCount !== 1 ? 's' : ''}</span>
                          <p className="scammer-reason">
                            <strong>Reason:</strong> {profile.reason}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </aside>

        </div>
      </main>

      {/* EDIT ITEM MODAL (PUT /api/items/{id}) */}
      {editingPost && (
        <div className="modal-backdrop" onClick={() => setEditingPost(null)}>
          <div className="modal-content torn-paper tape-top" onClick={(e) => e.stopPropagation()}>
            <header className="modal-header">
              <h2>Edit Found Item Listing</h2>
              <button className="modal-close-btn" onClick={() => setEditingPost(null)}>
                &times;
              </button>
            </header>

            <form onSubmit={handleUpdateItemSubmit}>
              <div className="form-group">
                <label htmlFor="editTitle">Item Title</label>
                <input
                  id="editTitle"
                  className="form-input"
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="editLocation">Location</label>
                <input
                  id="editLocation"
                  className="form-input"
                  type="text"
                  value={editLocation}
                  onChange={(e) => setEditLocation(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="editDesc">Description</label>
                <textarea
                  id="editDesc"
                  className="form-input"
                  rows={4}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>Item Image (Upload Photo to Database)</label>
                {editImage && (
                  <img
                    src={editImage}
                    alt="Edit Item Preview"
                    style={{ width: '100%', maxHeight: '180px', objectFit: 'cover', borderRadius: '12px', marginBottom: '8px', border: '1px solid var(--border)' }}
                  />
                )}
                {editImageError && <span className="field-error-text">{editImageError}</span>}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleEditItemImageUpload}
                  className="form-input"
                  style={{ padding: '8px 12px', fontSize: '0.85rem' }}
                />
              </div>

              <div style={{ marginTop: '24px', display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                <button className="secondary-button" type="button" onClick={() => setEditingPost(null)}>
                  Cancel
                </button>
                <button className="primary-button" type="submit">
                  Save Changes -&gt;
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FLAG SCAMMER MODAL (POST /api/scammers) */}
      {showScammerModal && (
        <div className="modal-backdrop" onClick={() => setShowScammerModal(false)}>
          <div className="modal-content torn-paper tape-top" onClick={(e) => e.stopPropagation()}>
            <header className="modal-header">
              <h2>Flag Scammer / Fake Claimant</h2>
              <button className="modal-close-btn" onClick={() => setShowScammerModal(false)}>
                &times;
              </button>
            </header>

            <form onSubmit={handleCreateScammer}>
              <div className="form-group">
                <label htmlFor="scammerName">Full Name</label>
                <input
                  id="scammerName"
                  className="form-input"
                  type="text"
                  placeholder="e.g. Rahul Verma"
                  value={scammerName}
                  onChange={(e) => setScammerName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="scammerHandle">Username / Handle</label>
                <input
                  id="scammerHandle"
                  className="form-input"
                  type="text"
                  placeholder="e.g. @rahul_v99"
                  value={scammerHandle}
                  onChange={(e) => setScammerHandle(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label htmlFor="scammerCount">Number of Failed / False Claims</label>
                <input
                  id="scammerCount"
                  className="form-input"
                  type="number"
                  min="1"
                  value={scammerCount}
                  onChange={(e) => setScammerCount(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="scammerReason">Reason for Flagging</label>
                <textarea
                  id="scammerReason"
                  className="form-input"
                  rows={3}
                  placeholder="e.g. Fake invoice provided, failed serial number verification..."
                  value={scammerReason}
                  onChange={(e) => setScammerReason(e.target.value)}
                  required
                />
              </div>

              <div style={{ marginTop: '24px', display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                <button className="secondary-button" type="button" onClick={() => setShowScammerModal(false)}>
                  Cancel
                </button>
                <button className="primary-button" type="submit">
                  Flag Scammer Profile -&gt;
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE FOUND ITEM POST MODAL */}
      {showNewPostModal && (
        <div className="modal-backdrop" onClick={() => setShowNewPostModal(false)}>
          <div className="modal-content torn-paper tape-top" onClick={(e) => e.stopPropagation()}>
            <header className="modal-header">
              <h2>Report a Found Item</h2>
              <button className="modal-close-btn" onClick={() => setShowNewPostModal(false)}>
                &times;
              </button>
            </header>

            <form onSubmit={handleCreatePost}>
              <div className="demo-badge">
                Only FOUND items can be posted on this network!
              </div>

              <div className="form-group">
                <label htmlFor="postTitle">Item Title</label>
                <input
                  id="postTitle"
                  className="form-input"
                  type="text"
                  placeholder="e.g. Found Brown Leather Bi-Fold Wallet"
                  value={newPostTitle}
                  onChange={(e) => setNewPostTitle(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="postLoc">Location Where Found</label>
                <input
                  id="postLoc"
                  className="form-input"
                  type="text"
                  placeholder="e.g. Central Park Bench near 5th Ave station"
                  value={newPostLocation}
                  onChange={(e) => setNewPostLocation(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="postDesc">Item Description &amp; Details</label>
                <textarea
                  id="postDesc"
                  className="form-input"
                  rows={4}
                  placeholder="Describe the general item appearance without giving away secret proof details..."
                  value={newPostDesc}
                  onChange={(e) => setNewPostDesc(e.target.value)}
                  required
                />
              </div>

              {/* ITEM IMAGE FILE UPLOAD */}
              <div className="form-group">
                <label>Item Image (Upload Photo to Database)</label>
                {newPostImage && (
                  <img
                    src={newPostImage}
                    alt="Found Item Preview"
                    style={{ width: '100%', maxHeight: '200px', objectFit: 'cover', borderRadius: '12px', marginBottom: '10px', border: '1.5px solid var(--border)' }}
                  />
                )}
                {imageError && <span className="field-error-text">{imageError}</span>}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleNewPostImageUpload}
                  className="form-input"
                  style={{ padding: '8px 12px', fontSize: '0.85rem' }}
                />
              </div>

              <div style={{ marginTop: '24px', display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                <button className="secondary-button" type="button" onClick={() => setShowNewPostModal(false)}>
                  Cancel
                </button>
                <button className="primary-button" type="submit">
                  Publish Found Item -&gt;
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* AUTHENTICATION REQUIRED PROMPT MODAL */}
      {showAuthModal && (
        <div className="modal-backdrop" onClick={() => setShowAuthModal(false)}>
          <div
            className="modal-content torn-paper tape-top"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '440px', textAlign: 'center', padding: '32px 24px' }}
          >
            <header className="modal-header" style={{ justifyContent: 'center', position: 'relative', marginBottom: '16px' }}>
              <h2 style={{ margin: 0 }}>Login Required</h2>
              <button
                className="modal-close-btn"
                onClick={() => setShowAuthModal(false)}
                style={{ position: 'absolute', right: 0, top: '-4px' }}
                aria-label="Close"
              >
                &times;
              </button>
            </header>

            <p style={{ color: 'var(--ink-soft)', marginBottom: '24px', fontSize: '0.95rem', lineHeight: '1.5' }}>
              {authActionReason
                ? `Login is required to ${authActionReason}. Please log in or register an account.`
                : 'Login is required to proceed. Please log in or register an account.'}
            </p>

            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <a
                href="#login"
                className="primary-button"
                onClick={() => setShowAuthModal(false)}
                style={{ textDecoration: 'none', minWidth: '110px', textAlign: 'center', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
              >
                Login
              </a>
              <a
                href="#register"
                className="secondary-button"
                onClick={() => setShowAuthModal(false)}
                style={{ textDecoration: 'none', minWidth: '110px', textAlign: 'center', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
              >
                Register
              </a>
            </div>
          </div>
        </div>
      )}

      {/* MOBILE SCAMMER BOARD DRAWER */}
      {showDrawer && (
        <div className="drawer-backdrop" onClick={() => setShowDrawer(false)}>
          <div className="drawer-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-handle" />
            <header className="drawer-header">
              <div>
                <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Scammer Leaderboard</h3>
                <small style={{ color: 'var(--ink-muted)' }}>Flagged Profiles &amp; Fake Claimants</small>
              </div>
              <button
                className="modal-close-btn"
                onClick={() => setShowDrawer(false)}
                aria-label="Close"
              >
                &times;
              </button>
            </header>

            <p style={{ fontSize: '0.82rem', color: 'var(--ink-soft)', margin: '14px 0 16px' }}>
              Profiles publicly flagged for submitting false ownership claims without proof:
            </p>

            <div className="scammer-profile-list">
              {scammers.length === 0 ? (
                <p style={{ fontSize: '0.85rem', color: 'var(--ink-muted)', fontStyle: 'italic', textAlign: 'center', padding: '20px 0' }}>
                  No flagged scammer profiles in database yet.
                </p>
              ) : (
                scammers.map((profile) => (
                  <div key={profile.id} className="scammer-profile-card sticky-note">
                    <img className="scammer-profile-avatar" src={profile.avatar || DEFAULT_AVATAR} alt={profile.fullName} />

                    <div className="scammer-profile-info">
                      <strong className="scammer-fullname">{profile.fullName}</strong>
                      <span className="scammer-username">{profile.username}</span>
                      <span className="badge-red">{profile.failedClaimsCount} Fake Claim{profile.failedClaimsCount !== 1 ? 's' : ''}</span>
                      <p className="scammer-reason">
                        <strong>Reason:</strong> {profile.reason}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default HomePage
