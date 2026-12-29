import { useEffect, useState } from 'react'
import BookmarkBorderOutlinedIcon from '@mui/icons-material/BookmarkBorderOutlined'
import BookmarkOutlinedIcon from '@mui/icons-material/BookmarkOutlined'
import ChatBubbleOutlineOutlinedIcon from '@mui/icons-material/ChatBubbleOutlineOutlined'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import FavoriteBorderOutlinedIcon from '@mui/icons-material/FavoriteBorderOutlined'
import FavoriteOutlinedIcon from '@mui/icons-material/FavoriteOutlined'
import MoreHorizOutlinedIcon from '@mui/icons-material/MoreHorizOutlined'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import type { CommunityComment, CommunityPerson, CommunityPost, MentionablePerson } from '@/api'
import { catalogTitle, useI18n } from '@/i18n'
import { ApiError, apiFile, createCommunityComment, getCommunityComments, getCommunityLikes } from '@/api'
import { AppButton } from '@/components/ui'
import { UserAvatar } from '@/components/user'
import { formatFeedAgo, kindLabel, personName, postBody, postKind, postTitle, stripPostHtml } from './format'
import { MentionField, MentionText } from './MentionField'

export function PostCard({
  post,
  people,
  decolorize,
  busy,
  onLike,
  onBookmark,
  onEdit,
  onDelete,
  startOpen = false,
}: {
  post: CommunityPost
  people: MentionablePerson[]
  decolorize: boolean
  busy: boolean
  onLike: () => void
  onBookmark: () => void
  onEdit: (note: string) => Promise<void>
  onDelete: () => Promise<void>
  startOpen?: boolean
}) {
  const { t } = useI18n()
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(stripPostHtml(post.note))
  const [saving, setSaving] = useState(false)
  const [openReplies, setOpenReplies] = useState(startOpen)
  const [comments, setComments] = useState<CommunityComment[] | null>(null)
  const [reply, setReply] = useState('')
  const [replyError, setReplyError] = useState('')
  const [sending, setSending] = useState(false)
  const [likesOpen, setLikesOpen] = useState(false)
  const [likers, setLikers] = useState<CommunityPerson[] | null>(null)
  const [likersLoading, setLikersLoading] = useState(false)
  const kind = postKind(post)
  const title = postTitle(post.note)
  const body = postBody(post.note)
  const [storedPreview, setStoredPreview] = useState<string | null>(null)

  useEffect(() => {
    if (!post.image_url || post.imagePreview) {
      setStoredPreview(null)
      return
    }
    let objectUrl: string | null = null
    let cancelled = false
    void apiFile(post.image_url)
      .then((blob) => {
        if (cancelled) {
          return
        }
        objectUrl = URL.createObjectURL(blob)
        setStoredPreview(objectUrl)
      })
      .catch(() => {
        if (!cancelled) {
          setStoredPreview(null)
        }
      })
    return () => {
      cancelled = true
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl)
      }
    }
  }, [post.ID, post.imagePreview, post.image_url])

  useEffect(() => {
    setDraft(stripPostHtml(post.note))
    setEditing(false)
  }, [post.ID, post.note])

  useEffect(() => {
    if (startOpen) {
      setOpenReplies(true)
    }
  }, [startOpen, post.ID])

  useEffect(() => {
    if (!openReplies || comments !== null) {
      return
    }
    let cancelled = false
    void getCommunityComments(post.ID)
      .then((result) => {
        if (!cancelled) {
          setComments(result)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setComments([])
        }
      })
    return () => {
      cancelled = true
    }
  }, [openReplies, comments, post.ID])

  async function sendReply() {
    const note = reply.trim()
    if (!note || sending) {
      return
    }
    setSending(true)
    setReplyError('')
    try {
      const created = await createCommunityComment(post.ID, note)
      setComments((current) => [...(current ?? []), created])
      setReply('')
    } catch (error) {
      setReplyError(error instanceof ApiError ? error.message : t('community.replyFailed', 'The reply could not be posted.'))
    } finally {
      setSending(false)
    }
  }

  async function saveEdit() {
    const note = draft.trim()
    if (!note || saving) {
      return
    }
    setSaving(true)
    try {
      await onEdit(note)
      setEditing(false)
    } finally {
      setSaving(false)
    }
  }

  async function confirmDelete() {
    setMenuAnchor(null)
    if (!window.confirm(t('community.deletePost', 'Delete this post? This cannot be undone.'))) {
      return
    }
    await onDelete()
  }

  async function openLikes() {
    if (!post.num_likes) {
      return
    }
    setLikesOpen(true)
    setLikersLoading(true)
    try {
      setLikers(await getCommunityLikes(post.ID))
    } catch {
      setLikers([])
    } finally {
      setLikersLoading(false)
    }
  }

  return (
    <Box
      data-cy={`community-post-${post.ID}`}
      sx={{
        mb: 2,
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 3,
        overflow: 'hidden',
        bgcolor: 'common.white',
      }}
    >
      <Box sx={{ p: { xs: 1.5, md: 2 } }}>
        <Box sx={{ display: 'flex', gap: 1.25, alignItems: 'center' }}>
          <UserAvatar user={post.editor} size="md" decolorize={decolorize} />
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography sx={{ fontWeight: 800, lineHeight: 1.2 }}>{personName(post.editor)}</Typography>
            <Typography sx={{ color: 'text.secondary', fontSize: 13 }}>
              {[post.editor?.jobtitle, formatFeedAgo(post.mod_date)].filter(Boolean).join(' · ')}
            </Typography>
          </Box>
          {kind === 'idea' || kind === 'question' ? (
            <Chip size="small" label={t(`community.${kind}`, kindLabel(kind))} sx={{ fontWeight: 700 }} />
          ) : null}
          {post.can_edit ? (
            <>
              <IconButton size="small" aria-label={t('community.postActions', 'Post actions')} onClick={(event) => setMenuAnchor(event.currentTarget)}>
                <MoreHorizOutlinedIcon />
              </IconButton>
              <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
                <MenuItem
                  onClick={() => {
                    setMenuAnchor(null)
                    setDraft(stripPostHtml(post.note))
                    setEditing(true)
                  }}
                >
                  <EditOutlinedIcon fontSize="small" sx={{ mr: 1 }} />
                  {t('common.edit', 'Edit')}
                </MenuItem>
                <MenuItem onClick={() => void confirmDelete()} sx={{ color: 'error.main' }}>
                  <DeleteOutlinedIcon fontSize="small" sx={{ mr: 1 }} />
                  {t('common.delete', 'Delete')}
                </MenuItem>
              </Menu>
            </>
          ) : null}
        </Box>

        {editing ? (
          <Box sx={{ mt: 1.5 }}>
            <MentionField
              people={people}
              decolorize={decolorize}
              value={draft}
              onChange={setDraft}
              maxLength={10000}
              minRows={3}
            />
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: 1 }}>
              <AppButton variant="text" color="secondary" size="small" onClick={() => setEditing(false)}>
                {t('common.cancel', 'Cancel')}
              </AppButton>
              <AppButton size="small" disabled={!draft.trim() || saving} onClick={() => void saveEdit()}>
                {saving ? t('common.saving', 'Saving…') : t('common.save', 'Save')}
              </AppButton>
            </Box>
          </Box>
        ) : (
          <>
            <Typography sx={{ fontWeight: 800, fontSize: 18, mt: 1.5, color: 'secondary.main', lineHeight: 1.3 }}>
              <MentionText text={title} />
            </Typography>
            {body ? (
              <Typography sx={{ mt: 0.75, fontSize: 14, whiteSpace: 'pre-wrap', color: 'text.primary', lineHeight: 1.55 }}>
                <MentionText text={body} />
              </Typography>
            ) : null}
          </>
        )}

        {post.table ? (
          <Typography sx={{ mt: 1, fontSize: 12, color: 'info.main', fontWeight: 700 }}>
            {t('community.linkedTo', 'Linked to {table}', { table: catalogTitle(t, post.table, post.table) })}
            {post.item_ID ? ` #${post.item_ID}` : ''}
          </Typography>
        ) : null}
      </Box>

      {post.imagePreview || storedPreview ? (
        <Box
          component="img"
          src={post.imagePreview || storedPreview || ''}
          alt=""
          sx={{ display: 'block', width: '100%', height: { xs: 160, md: 220 }, objectFit: 'cover', bgcolor: 'grey.100' }}
        />
      ) : null}

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, px: 1, py: 0.75, borderTop: '1px solid', borderColor: 'divider' }}>
        <IconButton size="small" aria-label={t('community.like', 'Like')} disabled={busy} onClick={onLike} color={post.my_like ? 'error' : 'default'}>
          {post.my_like ? <FavoriteOutlinedIcon fontSize="small" /> : <FavoriteBorderOutlinedIcon fontSize="small" />}
        </IconButton>
        {post.num_likes ? (
          <Box
            component="button"
            type="button"
            onClick={() => void openLikes()}
            aria-label={t('community.showLikes', 'Show {count} likes', { count: post.num_likes })}
            sx={{
              border: 0,
              bgcolor: 'transparent',
              p: 0,
              minWidth: 16,
              fontSize: 13,
              font: 'inherit',
              color: 'text.primary',
              cursor: 'pointer',
              '&:hover': { textDecoration: 'underline' },
            }}
          >
            {post.num_likes}
          </Box>
        ) : (
          <Typography sx={{ fontSize: 13, minWidth: 16 }} />
        )}
        <IconButton size="small" aria-label={t('community.replies', 'Replies')} onClick={() => setOpenReplies((current) => !current)}>
          <ChatBubbleOutlineOutlinedIcon fontSize="small" color="info" />
        </IconButton>
        <Typography sx={{ fontSize: 13, minWidth: 16 }}>{post.num_comments || post.num_replies || ''}</Typography>
        <IconButton
          size="small"
          aria-label={t('common.save', 'Save')}
          disabled={busy}
          onClick={onBookmark}
          sx={{ ml: 'auto' }}
          color={post.my_bookmark ? 'info' : 'default'}
        >
          {post.my_bookmark ? <BookmarkOutlinedIcon fontSize="small" /> : <BookmarkBorderOutlinedIcon fontSize="small" />}
        </IconButton>
      </Box>

      {openReplies ? (
        <Box sx={{ px: 2, pb: 2, bgcolor: 'grey.50' }}>
          {comments === null ? null : comments.length === 0 ? (
            <Typography sx={{ py: 1.5, color: 'text.secondary', fontSize: 13 }}>{t('community.noReplies', 'No replies yet.')}</Typography>
          ) : (
            comments.map((comment) => (
              <Box key={comment.ID} sx={{ display: 'flex', gap: 1, py: 1.25, borderBottom: '1px solid', borderColor: 'divider' }}>
                <UserAvatar user={comment.editor} decolorize={decolorize} />
                <Box>
                  <Typography sx={{ fontWeight: 700, fontSize: 13 }}>
                    {personName(comment.editor)}
                    <Box component="span" sx={{ color: 'text.secondary', fontWeight: 500, ml: 0.75 }}>
                      {formatFeedAgo(comment.mod_date)}
                    </Box>
                  </Typography>
                  <Typography sx={{ fontSize: 14, whiteSpace: 'pre-wrap' }}>
                    <MentionText text={stripPostHtml(comment.note)} />
                  </Typography>
                </Box>
              </Box>
            ))
          )}
          {replyError ? (
            <Alert severity="error" sx={{ mt: 1.5 }} onClose={() => setReplyError('')}>
              {replyError}
            </Alert>
          ) : null}
          <Box sx={{ display: 'flex', gap: 1, mt: 1.5, alignItems: 'stretch' }}>
            <MentionField
              people={people}
              decolorize={decolorize}
              value={reply}
              onChange={setReply}
              maxLength={1000}
              size="small"
              placeholder={t('community.replyPlaceholder', 'Write a reply… use @ to mention')}
              onSubmit={() => void sendReply()}
            />
            <Box
              component="button"
              type="button"
              disabled={!reply.trim() || sending}
              onClick={() => void sendReply()}
              sx={{
                border: 0,
                borderRadius: 2,
                px: 1.5,
                bgcolor: 'secondary.main',
                color: 'common.white',
                fontWeight: 700,
                cursor: 'pointer',
                opacity: !reply.trim() || sending ? 0.5 : 1,
              }}
            >
              {t('community.reply', 'Reply')}
            </Box>
          </Box>
        </Box>
      ) : null}

      <Dialog open={likesOpen} onClose={() => setLikesOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: 800 }}>{t('community.likedBy', 'Liked by')}</DialogTitle>
        <DialogContent dividers sx={{ px: 0, py: 0 }}>
          {likersLoading ? (
            <Typography sx={{ p: 2, color: 'text.secondary', fontSize: 14 }}>{t('community.loading', 'Loading…')}</Typography>
          ) : !likers || likers.length === 0 ? (
            <Typography sx={{ p: 2, color: 'text.secondary', fontSize: 14 }}>{t('community.noLikes', 'No likes yet.')}</Typography>
          ) : (
            likers.map((person) => (
              <Box
                key={person.ID}
                sx={{ display: 'flex', alignItems: 'center', gap: 1.25, px: 2, py: 1.25, borderBottom: '1px solid', borderColor: 'divider' }}
              >
                <UserAvatar user={person} decolorize={decolorize} />
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 700, fontSize: 14 }}>{personName(person)}</Typography>
                  {person.jobtitle ? (
                    <Typography sx={{ color: 'text.secondary', fontSize: 12 }}>{person.jobtitle}</Typography>
                  ) : null}
                </Box>
              </Box>
            ))
          )}
        </DialogContent>
      </Dialog>
    </Box>
  )
}
