import { useEffect, useRef, useState } from 'react'
import KeyGate from './components/KeyGate'
import Header from './components/Header'
import OverdueIndicator from './components/OverdueIndicator'
import TodaySection from './components/TodaySection'
import HistorySection from './components/HistorySection'
import DebtSummary from './components/DebtSummary'
import HallOfFame from './components/HallOfFame'
import Highlights from './components/Highlights'
import MembersScreen from './components/MembersScreen'
import SettingsScreen from './components/SettingsScreen'
import RestaurantSpinner from './components/RestaurantSpinner'
import { useOverdueCount } from './hooks/useParticipants'
import { useMembers } from './hooks/useMembers'
import { useDebtSummary } from './hooks/useDebtSummary'
import { useMemberSpending } from './hooks/useMemberSpending'
import { useDarkMode } from './hooks/useDarkMode'
import { useIdentity } from './hooks/useIdentity'
import { useManaBudgets } from './hooks/useAppSettings'
import { primeMemberCache } from './components/MemberName'
import SeasonDecor from './components/SeasonDecor'
import { useSeason } from './hooks/useSeason'

const MASTER_KEY = import.meta.env.VITE_MASTER_KEY as string

function isUnlocked(): boolean {
  return localStorage.getItem('lunchapp_key') === MASTER_KEY
}

export default function App() {
  const [unlocked, setUnlocked] = useState(isUnlocked)
  const [overdueKey, setOverdueKey] = useState(0)
  const [mealAddedKey, setMealAddedKey] = useState(0)
  const [debtKey, setDebtKey] = useState(0)
  const [showMembers, setShowMembers] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const historyRef = useRef<HTMLElement>(null)

  const season = useSeason()
  const { dark, toggle: toggleDark } = useDarkMode()
  const { currentUser, setCurrentUser } = useIdentity()
  const { count: overdueCount, fetch: fetchOverdue } = useOverdueCount()
  const { members, refetch: refetchMembers } = useMembers()
  useEffect(() => { primeMemberCache(members) }, [members])
  const { groups: debtGroups, loading: debtLoading } = useDebtSummary(debtKey)
  const { entries: spending } = useMemberSpending(mealAddedKey)
  const { upvoteMana, downvoteMana, refetch: refetchManaBudgets } = useManaBudgets()

  const d = new Date()
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

  useEffect(() => {
    if (unlocked) fetchOverdue()
  }, [unlocked, fetchOverdue, overdueKey])

  function handleParticipantChanged() {
    setOverdueKey(k => k + 1)
    setDebtKey(k => k + 1)
    setMealAddedKey(k => k + 1)
  }

  function handleMealAdded() {
    setMealAddedKey(k => k + 1)
    setOverdueKey(k => k + 1)
    setDebtKey(k => k + 1)
  }

  function handleDebtSettled() {
    setOverdueKey(k => k + 1)
    setDebtKey(k => k + 1)
    setMealAddedKey(k => k + 1)
  }

  function scrollToHistory() {
    historyRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  if (!unlocked) {
    return <KeyGate season={season} onUnlock={() => setUnlocked(true)} />
  }

  return (
    <div className={`min-h-screen isolate ${season.pageBg}`}>
      <SeasonDecor season={season} />
      <Header season={season} dark={dark} onToggleDark={toggleDark} onOpenMembers={() => setShowMembers(true)} onOpenSettings={() => setShowSettings(true)} members={members} currentUser={currentUser} onChangeUser={setCurrentUser} />
      <OverdueIndicator count={overdueCount} onScrollToHistory={scrollToHistory} />
      <div className="relative max-w-xl lg:max-w-5xl mx-auto px-4 sm:px-6 pb-16">
        <div className="lg:flex lg:gap-8 lg:items-start">

          {/* Main column */}
          <div className="lg:flex-1 min-w-0">
            <Highlights />
            <HallOfFame groups={debtGroups} spending={spending} currentUser={currentUser} />
            <RestaurantSpinner today={today} currentUser={currentUser} upvoteMana={upvoteMana} downvoteMana={downvoteMana} />
            <TodaySection
              today={today}
              members={members}
              refreshKey={mealAddedKey}
              onMealAdded={handleMealAdded}
              onParticipantChanged={handleParticipantChanged}
              onMemberCreated={refetchMembers}
            />
            <div className="border-t border-teal-100/70 dark:border-slate-700/70 my-2" />
            {/* Debt summary inline — mobile only */}
            <div className="lg:hidden">
              <DebtSummary
                groups={debtGroups}
                loading={debtLoading}
                onSettled={handleDebtSettled}
                currentUser={currentUser}
              />
            </div>
            <HistorySection
              ref={historyRef}
              today={today}
              members={members}
              mealAddedKey={mealAddedKey}
              onParticipantChanged={handleParticipantChanged}
            />
          </div>

          {/* Sticky sidebar — desktop only */}
          <aside className="hidden lg:block w-72 flex-shrink-0 sticky top-20 pt-4">
            <DebtSummary
              groups={debtGroups}
              loading={debtLoading}
              onSettled={handleDebtSettled}
              currentUser={currentUser}
            />
          </aside>

        </div>
      </div>

      {showMembers && (
        <MembersScreen
          members={members}
          onClose={() => setShowMembers(false)}
          onChanged={refetchMembers}
          onRenamed={(oldName, newName) => {
            // Tên cũ nằm trong meals/participants/votes nên phải tải lại các phần đó
            handleParticipantChanged()
            if (currentUser.toLowerCase() === oldName.toLowerCase()) setCurrentUser(newName)
          }}
        />
      )}

      {showSettings && (
        <SettingsScreen
          upvoteMana={upvoteMana}
          downvoteMana={downvoteMana}
          onClose={() => setShowSettings(false)}
          onChanged={refetchManaBudgets}
        />
      )}
    </div>
  )
}
