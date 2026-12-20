import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../components/ui'
import OverviewTab from './OverviewTab'
import CentersTab from './CentersTab'
import ServicesTab from './ServicesTab'
import CountersTab from './CountersTab'
import PeopleTab from './PeopleTab'

const TABS = [
  { id: 'overview', label: 'Today', component: OverviewTab },
  { id: 'centers', label: 'Centers', component: CentersTab },
  { id: 'services', label: 'Services', component: ServicesTab },
  { id: 'counters', label: 'Counters', component: CountersTab },
  { id: 'people', label: 'Staff & users', component: PeopleTab },
]

export default function AdminDashboard() {
  const [params, setParams] = useSearchParams()
  const activeId = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'overview'
  const Active = TABS.find((t) => t.id === activeId).component

  return (
    <>
      <PageHeader title="Admin dashboard">
        Set up service centers, the services they offer and the counters that serve them.
      </PageHeader>

      <div className="mb-8 overflow-x-auto border-b border-line">
        <div className="flex min-w-max gap-1" role="tablist" aria-label="Dashboard sections">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={tab.id === activeId}
              onClick={() => setParams(tab.id === 'overview' ? {} : { tab: tab.id })}
              className={`-mb-px border-b-2 px-4 py-2.5 text-[15px] font-semibold transition-colors ${
                tab.id === activeId
                  ? 'border-signal text-signal-dark'
                  : 'border-transparent text-ink-soft hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div role="tabpanel">
        <Active />
      </div>
    </>
  )
}
