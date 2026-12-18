// Retained Miloma screens (milk entry, income and buyer management, feed stock, team, CSV export, buyer portal).
// Their data logic is unchanged; they are rendered inside the new layout.
import { useNavigate } from 'react-router-dom'
import { Legacy } from '../components/ui'
import Milk from '../legacy/Milk'
import Income from '../legacy/Income'
import Feed from '../legacy/Feed'
import Team from '../legacy/Team'
import Export from '../legacy/Export'
import BuyerHome from '../legacy/BuyerHome'

export const MilkEntryPage = () => <Legacy><Milk /></Legacy>
export const FeedPage = () => <Legacy><Feed /></Legacy>
export const BuyerPortalPage = () => <Legacy><BuyerHome /></Legacy>
export function IncomePage() { const nav = useNavigate(); return <Legacy><Income back={() => nav('/')} /></Legacy> }
export function TeamPage() { const nav = useNavigate(); return <Legacy><Team back={() => nav('/')} /></Legacy> }
export function ExportPage() { const nav = useNavigate(); return <Legacy><Export back={() => nav('/')} /></Legacy> }
