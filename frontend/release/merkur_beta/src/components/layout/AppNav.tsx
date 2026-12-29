import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import type { MouseEvent } from 'react'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'
import MenuIcon from '@mui/icons-material/Menu'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Collapse from '@mui/material/Collapse'
import Divider from '@mui/material/Divider'
import Drawer from '@mui/material/Drawer'
import IconButton from '@mui/material/IconButton'
import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import ListSubheader from '@mui/material/ListSubheader'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { AuthUser } from '@/api'
import { getScoutMenu } from '@/api/scout'
import type { ScoutMenuEvent } from '@/api/scout'
import { APP_PATHS, useAppPath } from '@/routing'
import type { NavChild, NavItem, NavLabelBreakpoint, NavLinkItem } from '@/config/navigation'
import { getMainNavigation, NAV_BREAKPOINTS } from '@/config/navigation'
import { useI18n } from '@/i18n'
import { UserAvatar } from '@/components/user'
import { HeaderSearchButton } from './HeaderSearchButton'
import { LanguageSwitcher } from './LanguageSwitcher'

type AppNavProps = {
  user: AuthUser | null
  onLogout: () => void | Promise<void>
}

function isDivider(item: NavChild): item is Extract<NavChild, { type: 'divider' }> {
  return item.type === 'divider'
}

function isHeading(item: NavChild): item is Extract<NavChild, { type: 'heading' }> {
  return item.type === 'heading'
}

function navHrefPath(href?: string): string {
  return href ? href.split('?')[0] : ''
}

function navChildIsActive(child: NavChild, path: string): boolean {
  if (isDivider(child) || isHeading(child)) {
    return false
  }
  const childPath = navHrefPath(child.path)
  if (childPath && (path === childPath || (childPath !== '/' && path.startsWith(`${childPath}/`)))) {
    return true
  }
  return Boolean(child.children?.some((nested) => navChildIsActive(nested, path)))
}

function navItemIsActive(item: NavItem, path: string): boolean {
  const itemPath = navHrefPath(item.path)
  if (itemPath && (path === itemPath || (itemPath !== '/' && path.startsWith(`${itemPath}/`)))) {
    return true
  }

  return Boolean(item.children?.some((child) => navChildIsActive(child, path)))
}

function labelSx(breakpoint?: NavLabelBreakpoint) {
  if (!breakpoint) {
    return undefined
  }

  const minWidth = NAV_BREAKPOINTS[breakpoint]

  return {
    display: 'none',
    [`@media (min-width:${minWidth}px)`]: { display: 'inline' },
  }
}

function menuIdFor(prefix: string, itemId: string) {
  return `${prefix}-${itemId}`
}

export function AppNav({ user, onLogout }: AppNavProps) {
  const { path, navigate } = useAppPath()
  const { t } = useI18n()
  const isDesktop = useMediaQuery(`(min-width:${NAV_BREAKPOINTS.desktop}px)`, {
    noSsr: true,
  })
  const [scoutEvents, setScoutEvents] = useState<ScoutMenuEvent[]>([])
  const items = useMemo(() => getMainNavigation(user, scoutEvents, t), [user, scoutEvents, t])
  const idPrefix = useId()
  const drawerId = `${idPrefix}-drawer`
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const [openNestedId, setOpenNestedId] = useState<string | null>(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [mobileExpanded, setMobileExpanded] = useState<string | null>(null)

  useEffect(() => {
    if (!user) {
      setScoutEvents([])
      return
    }
    let cancelled = false
    void getScoutMenu()
      .then((result) => {
        if (!cancelled) {
          setScoutEvents(result.events)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setScoutEvents([])
        }
      })
    return () => {
      cancelled = true
    }
  }, [user])

  const closeMenu = useCallback(() => {
    setOpenMenuId(null)
    setMenuAnchor(null)
    setOpenNestedId(null)
  }, [])

  const toggleMenu = useCallback(
    (id: string, event: MouseEvent<HTMLElement>) => {
      event.preventDefault()
      if (openMenuId === id) {
        setOpenMenuId(null)
        setMenuAnchor(null)
        setOpenNestedId(null)
        return
      }

      setOpenMenuId(id)
      setMenuAnchor(event.currentTarget)
      setOpenNestedId(null)
    },
    [openMenuId],
  )

  const selectItem = useCallback(
    (item: NavLinkItem) => {
      closeMenu()
      setMobileOpen(false)
      if (item.action === 'logout') {
        void onLogout()
        navigate(APP_PATHS.home)
        return
      }
      if (item.path) {
        navigate(item.path)
      }
    },
    [closeMenu, navigate, onLogout],
  )

  const avatar = (
    <Box sx={{ display: 'inline-flex', alignItems: 'center' }}>
      <UserAvatar
        user={user}
        decolorize={Boolean(user?.decolorize_avatars)}
        showHoverDetails
        data-cy="nav-profile"
        onClick={() => navigate(APP_PATHS.profile)}
      />
    </Box>
  )

  if (!isDesktop) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, ml: 'auto' }}>
        <IconButton
          data-cy="nav-menu"
          aria-label={t('nav.openMenu', 'Open menu')}
          aria-controls={mobileOpen ? drawerId : undefined}
          aria-expanded={mobileOpen}
          aria-haspopup="dialog"
          onClick={() => setMobileOpen(true)}
          sx={{ color: 'merkur.yellow' }}
        >
          <MenuIcon />
        </IconButton>
        <HeaderSearchButton />
        <LanguageSwitcher tone="brand" />
        {avatar}
        <Drawer
          anchor="right"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          slotProps={{
            paper: {
              id: drawerId,
              'aria-label': t('nav.mainMenu', 'Main menu'),
              sx: {
                pt: 'env(safe-area-inset-top, 0px)',
                pb: 'env(safe-area-inset-bottom, 0px)',
              },
            },
          }}
        >
          <Box sx={{ width: 300, pt: 1 }}>
            <List>
              {items.map((item) => (
                <MobileNavItem
                  key={item.id}
                  item={item}
                  expanded={mobileExpanded === item.id}
                  onToggle={() =>
                    setMobileExpanded((current) => (current === item.id ? null : item.id))
                  }
                  onSelect={selectItem}
                />
              ))}
            </List>
          </Box>
        </Drawer>
      </Box>
    )
  }

  const openItem = items.find((item) => item.id === openMenuId)

  return (
    <>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          flex: 1,
          ml: 0.5,
          minWidth: 0,
        }}
      >
        <Box
          component="nav"
          aria-label={t('nav.main', 'Main')}
          sx={{
            display: 'flex',
            alignItems: 'center',
            flex: 1,
            minWidth: 0,
          }}
        >
          {items.map((item) => {
            const Icon = item.icon
            const hasChildren = Boolean(item.children?.length)
            const isOpen = openMenuId === item.id
            const isActive = navItemIsActive(item, path)
            const controlsId = hasChildren ? menuIdFor(idPrefix, item.id) : undefined

            return (
              <Button
                key={item.id}
                color="inherit"
                data-cy={`nav-${item.id}`}
                aria-label={item.label}
                aria-haspopup={hasChildren ? 'menu' : undefined}
                aria-controls={isOpen ? controlsId : undefined}
                aria-expanded={hasChildren ? isOpen : undefined}
                onClick={
                  hasChildren
                    ? (event) => toggleMenu(item.id, event)
                    : item.path
                      ? () => navigate(item.path as string)
                      : undefined
                }
                startIcon={<Icon fontSize="small" />}
                endIcon={
                  hasChildren ? (
                    <KeyboardArrowDownIcon sx={{ fontSize: 18 }} aria-hidden />
                  ) : undefined
                }
                sx={{
                  color: isActive ? 'secondary.main' : 'merkur.yellow',
                  bgcolor: isActive ? 'rgba(255,255,255,0.92)' : 'transparent',
                  fontWeight: 400,
                  // Exhibition (and peers): keep regular weight even if theme.button is bold
                  '& .MuiButton-label, &': { fontWeight: 400 },
                  px: 1,
                  minWidth: 0,
                  whiteSpace: 'nowrap',
                  borderRadius: 0,
                  borderBottom: isActive ? '3px solid' : '3px solid transparent',
                  borderColor: isActive ? 'info.main' : 'transparent',
                  '& .MuiButton-startIcon': { mr: item.labelFrom ? 0.5 : 0.75 },
                  '&:hover': { bgcolor: isActive ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.08)' },
                }}
              >
                <Box component="span" sx={labelSx(item.labelFrom)}>
                  {item.label}
                </Box>
              </Button>
            )
          })}
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0, pl: 1 }}>
          <HeaderSearchButton />
          <LanguageSwitcher tone="brand" />
          {avatar}
        </Box>
      </Box>

      {openItem?.children ? (
        <Menu
          id={menuIdFor(idPrefix, openItem.id)}
          anchorEl={menuAnchor}
          open={Boolean(menuAnchor)}
          onClose={closeMenu}
          slotProps={{
            paper: {
              sx: { minWidth: 240, maxHeight: 520, mt: 0.5 },
            },
            list: {
              'aria-label': openItem.label,
            },
          }}
        >
          {openItem.children.map((child, index) =>
            isDivider(child) ? (
              <Divider key={`${openItem.id}-divider-${index}`} />
            ) : isHeading(child) ? (
              <ListSubheader key={child.id} sx={{ fontSize: 12, fontWeight: 700, lineHeight: '32px', bgcolor: 'transparent' }}>
                {child.label}
              </ListSubheader>
            ) : (
              <DesktopNavChild
                key={child.id}
                item={child}
                expanded={openNestedId === child.id}
                onToggle={() => setOpenNestedId((current) => (current === child.id ? null : child.id))}
                onSelect={selectItem}
              />
            ),
          )}
        </Menu>
      ) : null}
    </>
  )
}

function DesktopNavChild({
  item,
  expanded,
  onToggle,
  onSelect,
}: {
  item: NavLinkItem
  expanded: boolean
  onToggle: () => void
  onSelect: (item: NavLinkItem) => void
}) {
  const hasChildren = Boolean(item.children?.length)

  if (!hasChildren) {
    return (
      <MenuItem data-cy={`nav-${item.id}`} onClick={() => onSelect(item)}>
        {item.icon ? (
          <ListItemIcon>
            <item.icon fontSize="small" />
          </ListItemIcon>
        ) : null}
        <ListItemText
          primary={item.label}
          secondary={item.description}
          slotProps={{
            primary: {
              sx: { fontWeight: 400 },
            },
          }}
        />
      </MenuItem>
    )
  }

  return (
    <>
      <MenuItem data-cy={`nav-${item.id}`} onClick={onToggle}>
        {item.icon ? (
          <ListItemIcon>
            <item.icon fontSize="small" />
          </ListItemIcon>
        ) : null}
        <ListItemText
          primary={item.label}
          slotProps={{
            primary: {
              sx: { fontWeight: 400 },
            },
          }}
        />
        {expanded ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
      </MenuItem>
      {expanded
        ? item.children?.map((child, index) =>
            isDivider(child) ? (
              <Divider key={`${item.id}-divider-${index}`} />
            ) : isHeading(child) ? (
              <ListSubheader key={child.id} sx={{ fontSize: 12, fontWeight: 700, lineHeight: '32px', bgcolor: 'transparent' }}>
                {child.label}
              </ListSubheader>
            ) : (
              <MenuItem key={child.id} data-cy={`nav-${child.id}`} sx={{ pl: 4 }} onClick={() => onSelect(child)}>
                {child.icon ? (
                  <ListItemIcon>
                    <child.icon fontSize="small" />
                  </ListItemIcon>
                ) : null}
                <ListItemText primary={child.label} />
              </MenuItem>
            ),
          )
        : null}
    </>
  )
}

function MobileNavItem({
  item,
  expanded,
  onToggle,
  onSelect,
}: {
  item: NavItem
  expanded: boolean
  onToggle: () => void
  onSelect: (item: NavLinkItem) => void
}) {
  const Icon = item.icon
  const hasChildren = Boolean(item.children?.length)
  const panelId = `${item.id}-submenu`

  if (!hasChildren) {
    return (
      <ListItemButton data-cy={`nav-${item.id}`} onClick={() => onSelect({ id: item.id, label: item.label, path: item.path })}>
        <ListItemIcon>
          <Icon />
        </ListItemIcon>
        <ListItemText
          primary={item.label}
          slotProps={{ primary: { sx: { fontWeight: 400 } } }}
        />
      </ListItemButton>
    )
  }

  return (
    <>
      <ListItemButton
        data-cy={`nav-${item.id}`}
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls={panelId}
      >
        <ListItemIcon>
          <Icon />
        </ListItemIcon>
        <ListItemText
          primary={item.label}
          slotProps={{ primary: { sx: { fontWeight: 400 } } }}
        />
        {expanded ? <ExpandLessIcon aria-hidden /> : <ExpandMoreIcon aria-hidden />}
      </ListItemButton>
      <Collapse id={panelId} in={expanded} timeout="auto" unmountOnExit>
        <List disablePadding>
          {item.children?.map((child, index) =>
            isDivider(child) ? (
              <Divider key={`${item.id}-divider-${index}`} />
            ) : isHeading(child) ? (
              <ListSubheader key={child.id} sx={{ fontSize: 12, fontWeight: 700, lineHeight: '32px' }}>
                {child.label}
              </ListSubheader>
            ) : (
              <MobileNavChild key={child.id} item={child} depth={1} onSelect={onSelect} />
            ),
          )}
        </List>
      </Collapse>
    </>
  )
}

function MobileNavChild({
  item,
  depth,
  onSelect,
}: {
  item: NavLinkItem
  depth: number
  onSelect: (item: NavLinkItem) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const hasChildren = Boolean(item.children?.length)
  const panelId = `${item.id}-submenu`

  if (!hasChildren) {
    return (
      <ListItemButton data-cy={`nav-${item.id}`} sx={{ pl: 2 + depth * 2 }} onClick={() => onSelect(item)}>
        {item.icon ? (
          <ListItemIcon>
            <item.icon fontSize="small" />
          </ListItemIcon>
        ) : null}
        <ListItemText
          primary={item.label}
          secondary={item.description}
          slotProps={{
            primary: {
              sx: { fontWeight: 400 },
            },
          }}
        />
      </ListItemButton>
    )
  }

  return (
    <>
      <ListItemButton
        data-cy={`nav-${item.id}`}
        sx={{ pl: 2 + depth * 2 }}
        onClick={() => setExpanded((current) => !current)}
        aria-expanded={expanded}
        aria-controls={panelId}
      >
        {item.icon ? (
          <ListItemIcon>
            <item.icon fontSize="small" />
          </ListItemIcon>
        ) : null}
        <ListItemText
          primary={item.label}
          slotProps={{ primary: { sx: { fontWeight: 400 } } }}
        />
        {expanded ? <ExpandLessIcon aria-hidden /> : <ExpandMoreIcon aria-hidden />}
      </ListItemButton>
      <Collapse id={panelId} in={expanded} timeout="auto" unmountOnExit>
        <List disablePadding>
          {item.children?.map((child, index) =>
            isDivider(child) ? (
              <Divider key={`${item.id}-divider-${index}`} />
            ) : isHeading(child) ? (
              <ListSubheader key={child.id} sx={{ fontSize: 12, fontWeight: 700, lineHeight: '32px', pl: 2 + (depth + 1) * 2 }}>
                {child.label}
              </ListSubheader>
            ) : (
              <MobileNavChild key={child.id} item={child} depth={depth + 1} onSelect={onSelect} />
            ),
          )}
        </List>
      </Collapse>
    </>
  )
}
