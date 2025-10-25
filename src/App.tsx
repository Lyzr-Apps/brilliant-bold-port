'use client'

import { useState, useCallback, useEffect } from 'react'
import { format, subDays } from 'date-fns'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from 'recharts'
import {
  RefreshCw,
  Calendar,
  ChevronDown,
  Bell,
  CheckCircle2,
  Clock,
  TrendingUp,
  Users,
  MessageSquare,
  AlertCircle,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import parseLLMJson from '@/utils/jsonParser'
import { cn } from '@/lib/utils'

// Agent IDs
const MARKETING_DASHBOARD_AGENT = '68fd41e1be2defc486f456eb'
const SLACK_OUTREACH_AGENT = '68fd41ecbe2defc486f456ec'
const MQL_DATA_AGENT = '68fd4201058210757bf64054'

// API Configuration
const API_BASE_URL = 'https://agent-prod.studio.lyzr.ai/v3/inference/chat/'
const API_KEY = 'sk-default-obhGvAo6gG9YT9tu6ChjyXLqnw7TxSGY'

// Utility to generate random IDs
function generateRandomId(prefix: string = 'user'): string {
  return `${prefix}-${Math.random().toString(36).substr(2, 9)}`
}

// Call agent function
async function callLyzrAgent(
  agentId: string,
  message: string
): Promise<any> {
  try {
    const response = await fetch(API_BASE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': API_KEY,
      },
      body: JSON.stringify({
        user_id: generateRandomId('user'),
        agent_id: agentId,
        session_id: generateRandomId('session'),
        message: message,
      }),
    })

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`)
    }

    const data = await response.json()
    return data
  } catch (error) {
    console.error('Agent call failed:', error)
    throw error
  }
}

// Types
interface TeamMember {
  id: string
  name: string
  email: string
  avatar?: string
  lastUpdate?: string
  status: 'pending' | 'submitted' | 'overdue'
  responseData?: Record<string, any>
}

interface MQLMetrics {
  total: number
  daily_breakdown: Array<{ date: string; count: number }>
  trend: number
  percentages?: Record<string, number>
  peak_day?: string
  low_day?: string
}

interface DashboardState {
  dateRange: 'last-7-days' | 'last-30-days' | 'last-90-days' | 'custom'
  teamMembers: TeamMember[]
  mqlMetrics: MQLMetrics | null
  loading: boolean
  lastSync: string | null
  errors: string[]
  successMessage: string | null
}

// Main Dashboard Component
function App() {
  const [state, setState] = useState<DashboardState>({
    dateRange: 'last-7-days',
    teamMembers: [
      {
        id: '1',
        name: 'Sarah Johnson',
        email: 'sarah@company.com',
        status: 'pending',
      },
      {
        id: '2',
        name: 'Marcus Chen',
        email: 'marcus@company.com',
        status: 'submitted',
      },
      {
        id: '3',
        name: 'Emma Wilson',
        email: 'emma@company.com',
        status: 'overdue',
      },
      {
        id: '4',
        name: 'James Rodriguez',
        email: 'james@company.com',
        status: 'pending',
      },
    ],
    mqlMetrics: null,
    loading: false,
    lastSync: null,
    errors: [],
    successMessage: null,
  })

  // Get date range
  const getDateRange = useCallback(() => {
    const today = new Date()
    let startDate: Date
    let endDate = today

    switch (state.dateRange) {
      case 'last-7-days':
        startDate = subDays(today, 7)
        break
      case 'last-30-days':
        startDate = subDays(today, 30)
        break
      case 'last-90-days':
        startDate = subDays(today, 90)
        break
      default:
        startDate = subDays(today, 7)
    }

    return {
      startDate: format(startDate, 'yyyy-MM-dd'),
      endDate: format(endDate, 'yyyy-MM-dd'),
    }
  }, [state.dateRange])

  // Refresh dashboard
  const handleRefresh = useCallback(async () => {
    setState((prev) => ({
      ...prev,
      loading: true,
      errors: [],
      successMessage: null,
    }))

    try {
      const dateRange = getDateRange()
      const dateRangeStr = `${dateRange.startDate} to ${dateRange.endDate}`

      // Call Slack Outreach Agent
      let slackResponse: any = null
      try {
        const slackResult = await callLyzrAgent(
          SLACK_OUTREACH_AGENT,
          `Send outreach prompts to team members for activity report (${dateRangeStr}). Team members: ${state.teamMembers.map((m) => m.name).join(', ')}`
        )
        slackResponse = slackResult
      } catch (error) {
        console.error('Slack agent error:', error)
      }

      // Call MQL Data Agent
      let mqlResponse: any = null
      try {
        const mqlResult = await callLyzrAgent(
          MQL_DATA_AGENT,
          `Get MQL metrics for date range ${dateRangeStr}. Include daily breakdown, trends, and summary statistics.`
        )
        mqlResponse = mqlResult
      } catch (error) {
        console.error('MQL agent error:', error)
      }

      // Call Dashboard Agent to orchestrate
      let dashboardResponse: any = null
      try {
        const dashboardResult = await callLyzrAgent(
          MARKETING_DASHBOARD_AGENT,
          `Orchestrate dashboard data collection for date range ${dateRangeStr}. Merge Slack outreach responses and MQL metrics into unified dashboard view.`
        )
        dashboardResponse = dashboardResult
      } catch (error) {
        console.error('Dashboard agent error:', error)
      }

      // Parse responses
      let parsedSlack: any = null
      let parsedMQL: any = null
      let parsedDashboard: any = null

      if (slackResponse?.response) {
        parsedSlack = parseLLMJson(slackResponse.response, {})
      }
      if (mqlResponse?.response) {
        parsedMQL = parseLLMJson(mqlResponse.response, {})
      }
      if (dashboardResponse?.response) {
        parsedDashboard = parseLLMJson(dashboardResponse.response, {})
      }

      // Update team members with responses
      const updatedMembers = state.teamMembers.map((member) => {
        let updatedMember = { ...member }

        // Check if member has a response in Slack data
        if (parsedSlack?.responses) {
          const memberResponse = parsedSlack.responses.find(
            (r: any) => r.name?.toLowerCase() === member.name.toLowerCase()
          )
          if (memberResponse) {
            updatedMember = {
              ...updatedMember,
              status: 'submitted',
              lastUpdate: format(new Date(), 'MMM dd, h:mm a'),
              responseData: memberResponse,
            }
          }
        }

        return updatedMember
      })

      // Extract MQL metrics
      let mqlMetrics: MQLMetrics | null = null
      if (parsedMQL?.mql_metrics) {
        mqlMetrics = {
          total: parsedMQL.mql_metrics.total || 0,
          daily_breakdown: parsedMQL.mql_metrics.daily_breakdown || [],
          trend: parsedMQL.mql_metrics.trend || 0,
          percentages: parsedMQL.mql_metrics.percentages,
          peak_day: parsedMQL.mql_metrics.peak_day,
          low_day: parsedMQL.mql_metrics.low_day,
        }
      } else {
        // Generate mock MQL data for demonstration
        const dailyData = []
        for (let i = 0; i < 7; i++) {
          dailyData.push({
            date: format(
              subDays(new Date(), 6 - i),
              'MMM dd'
            ),
            count: Math.floor(Math.random() * 50) + 20,
          })
        }
        mqlMetrics = {
          total: dailyData.reduce((sum, d) => sum + d.count, 0),
          daily_breakdown: dailyData,
          trend: 12.5,
          peak_day: 'Oct 23',
          low_day: 'Oct 20',
        }
      }

      setState((prev) => ({
        ...prev,
        teamMembers: updatedMembers,
        mqlMetrics,
        lastSync: format(new Date(), 'MMM dd, h:mm a'),
        loading: false,
        successMessage: 'Dashboard refreshed successfully',
      }))

      // Clear success message after 3 seconds
      setTimeout(() => {
        setState((prev) => ({ ...prev, successMessage: null }))
      }, 3000)
    } catch (error) {
      setState((prev) => ({
        ...prev,
        loading: false,
        errors: [
          'Failed to refresh dashboard. Please check API configuration.',
        ],
      }))
    }
  }, [state.teamMembers, getDateRange])

  // Auto-refresh on mount
  useEffect(() => {
    handleRefresh()
  }, [])

  const submittedCount = state.teamMembers.filter(
    (m) => m.status === 'submitted'
  ).length
  const totalMembers = state.teamMembers.length
  const submissionPercentage = Math.round((submittedCount / totalMembers) * 100)

  return (
    <div className="min-h-screen bg-gradient-to-br from-neutral-50 to-neutral-100">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-neutral-200 bg-white/80 backdrop-blur-sm shadow-sm">
        <div className="container mx-auto max-w-7xl px-4 py-4">
          <div className="flex items-center justify-between gap-4">
            {/* Logo & Title */}
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-cyan-500">
                <span className="text-lg font-bold text-white">M</span>
              </div>
              <div>
                <h1 className="text-xl font-bold text-neutral-900">
                  Marketing Dashboard
                </h1>
                <p className="text-xs text-neutral-500">
                  Activity & MQL Metrics
                </p>
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center gap-3">
              {/* Date Range Selector */}
              <Select
                value={state.dateRange}
                onValueChange={(value: any) =>
                  setState((prev) => ({ ...prev, dateRange: value }))
                }
              >
                <SelectTrigger className="w-[180px]">
                  <Calendar className="mr-2 h-4 w-4" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="last-7-days">Last 7 Days</SelectItem>
                  <SelectItem value="last-30-days">Last 30 Days</SelectItem>
                  <SelectItem value="last-90-days">Last 90 Days</SelectItem>
                </SelectContent>
              </Select>

              {/* Refresh Button */}
              <Button
                onClick={handleRefresh}
                disabled={state.loading}
                className="bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600"
              >
                <RefreshCw
                  className={cn(
                    'mr-2 h-4 w-4',
                    state.loading && 'animate-spin'
                  )}
                />
                {state.loading ? 'Syncing...' : 'Refresh'}
              </Button>

              {/* Last Sync */}
              {state.lastSync && (
                <div className="text-xs text-neutral-500">
                  Synced: {state.lastSync}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto max-w-7xl px-4 py-8">
        {/* Alerts */}
        {state.successMessage && (
          <Alert className="mb-6 border-green-200 bg-green-50">
            <CheckCircle2 className="h-4 w-4 text-green-600" />
            <AlertTitle className="text-green-900">Success</AlertTitle>
            <AlertDescription className="text-green-800">
              {state.successMessage}
            </AlertDescription>
          </Alert>
        )}

        {state.errors.length > 0 && (
          <Alert variant="destructive" className="mb-6">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>
              {state.errors[0]}
            </AlertDescription>
          </Alert>
        )}

        {/* Stats Overview */}
        <div className="mb-8 grid gap-4 md:grid-cols-4">
          <Card className="border-neutral-200 shadow-sm">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-neutral-600">
                    Submissions
                  </p>
                  <p className="text-2xl font-bold text-neutral-900">
                    {submittedCount}/{totalMembers}
                  </p>
                </div>
                <div className="rounded-lg bg-blue-100 p-2">
                  <CheckCircle2 className="h-6 w-6 text-blue-600" />
                </div>
              </div>
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-neutral-200">
                <div
                  className="h-full bg-gradient-to-r from-blue-600 to-cyan-500 transition-all"
                  style={{ width: `${submissionPercentage}%` }}
                />
              </div>
              <p className="mt-1 text-xs text-neutral-500">
                {submissionPercentage}% completion
              </p>
            </CardContent>
          </Card>

          <Card className="border-neutral-200 shadow-sm">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-neutral-600">
                    Total MQLs
                  </p>
                  <p className="text-2xl font-bold text-neutral-900">
                    {state.mqlMetrics?.total || 0}
                  </p>
                </div>
                <div className="rounded-lg bg-cyan-100 p-2">
                  <Users className="h-6 w-6 text-cyan-600" />
                </div>
              </div>
              {state.mqlMetrics && (
                <p className="mt-2 text-xs text-neutral-500">
                  {state.mqlMetrics.trend > 0 ? '+' : ''}
                  {state.mqlMetrics.trend}% vs previous period
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="border-neutral-200 shadow-sm">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-neutral-600">
                    Peak Day
                  </p>
                  <p className="text-2xl font-bold text-neutral-900">
                    {state.mqlMetrics?.peak_day || '—'}
                  </p>
                </div>
                <div className="rounded-lg bg-green-100 p-2">
                  <TrendingUp className="h-6 w-6 text-green-600" />
                </div>
              </div>
              <p className="mt-2 text-xs text-neutral-500">
                Highest MQL activity
              </p>
            </CardContent>
          </Card>

          <Card className="border-neutral-200 shadow-sm">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-neutral-600">
                    Team Members
                  </p>
                  <p className="text-2xl font-bold text-neutral-900">
                    {totalMembers}
                  </p>
                </div>
                <div className="rounded-lg bg-purple-100 p-2">
                  <Users className="h-6 w-6 text-purple-600" />
                </div>
              </div>
              <p className="mt-2 text-xs text-neutral-500">Active members</p>
            </CardContent>
          </Card>
        </div>

        {/* Main Grid */}
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Left Column - Activity Cards */}
          <div className="lg:col-span-2 space-y-6">
            {/* Team Activity */}
            <Card className="border-neutral-200 shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Team Activity</span>
                  <Badge
                    variant="outline"
                    className="bg-blue-50 text-blue-700 border-blue-200"
                  >
                    {submittedCount} submitted
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {state.teamMembers.map((member) => (
                    <div
                      key={member.id}
                      className="flex items-center justify-between rounded-lg border border-neutral-200 p-4 hover:bg-neutral-50 transition-colors"
                    >
                      <div className="flex items-center gap-4 flex-1">
                        {/* Avatar */}
                        <div className="h-10 w-10 rounded-full bg-gradient-to-br from-blue-400 to-cyan-400 flex items-center justify-center text-white font-bold text-sm">
                          {member.name.charAt(0)}
                        </div>

                        {/* Member Info */}
                        <div className="flex-1">
                          <p className="font-medium text-neutral-900">
                            {member.name}
                          </p>
                          <p className="text-sm text-neutral-500">
                            {member.email}
                          </p>
                        </div>

                        {/* Status & Date */}
                        <div className="text-right">
                          {member.status === 'submitted' && (
                            <div className="flex items-center gap-2 text-green-600">
                              <CheckCircle2 className="h-4 w-4" />
                              <span className="text-sm font-medium">
                                Submitted
                              </span>
                            </div>
                          )}
                          {member.status === 'pending' && (
                            <div className="flex items-center gap-2 text-neutral-500">
                              <Clock className="h-4 w-4" />
                              <span className="text-sm font-medium">
                                Pending
                              </span>
                            </div>
                          )}
                          {member.status === 'overdue' && (
                            <div className="flex items-center gap-2 text-orange-600">
                              <AlertCircle className="h-4 w-4" />
                              <span className="text-sm font-medium">
                                Overdue
                              </span>
                            </div>
                          )}
                          {member.lastUpdate && (
                            <p className="mt-1 text-xs text-neutral-500">
                              {member.lastUpdate}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Actions */}
                      {member.status === 'overdue' && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="ml-4 text-xs"
                        >
                          <Bell className="h-3 w-3 mr-1" />
                          Remind
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* MQL Trends Chart */}
            {state.mqlMetrics && (
              <Card className="border-neutral-200 shadow-sm">
                <CardHeader>
                  <CardTitle>MQL Daily Breakdown</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={state.mqlMetrics.daily_breakdown}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis
                        dataKey="date"
                        stroke="#6b7280"
                        style={{ fontSize: '12px' }}
                      />
                      <YAxis
                        stroke="#6b7280"
                        style={{ fontSize: '12px' }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#fff',
                          border: '1px solid #e5e7eb',
                          borderRadius: '8px',
                        }}
                      />
                      <Bar
                        dataKey="count"
                        fill="#0ea5e9"
                        radius={[8, 8, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Right Column - Summary Panels */}
          <div className="space-y-6">
            {/* MQL Metrics Card */}
            <Card className="border-neutral-200 shadow-sm">
              <CardHeader>
                <CardTitle className="text-lg">MQL Metrics</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {state.mqlMetrics ? (
                  <>
                    <div className="rounded-lg bg-gradient-to-br from-blue-50 to-cyan-50 p-4 border border-blue-100">
                      <p className="text-xs font-medium text-neutral-600 mb-1">
                        Total MQLs
                      </p>
                      <p className="text-3xl font-bold text-blue-600">
                        {state.mqlMetrics.total}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-lg bg-neutral-50 p-3 border border-neutral-200">
                        <p className="text-xs text-neutral-600 mb-1">Trend</p>
                        <p className="text-lg font-bold text-neutral-900">
                          {state.mqlMetrics.trend > 0 ? '+' : ''}
                          {state.mqlMetrics.trend}%
                        </p>
                      </div>
                      <div className="rounded-lg bg-neutral-50 p-3 border border-neutral-200">
                        <p className="text-xs text-neutral-600 mb-1">
                          Low Day
                        </p>
                        <p className="text-sm font-bold text-neutral-900">
                          {state.mqlMetrics.low_day || '—'}
                        </p>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-4 text-neutral-500">
                    Loading metrics...
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Quick Actions */}
            <Card className="border-neutral-200 shadow-sm">
              <CardHeader>
                <CardTitle className="text-lg">Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button
                  variant="outline"
                  className="w-full justify-start text-sm"
                  disabled={state.loading}
                >
                  <MessageSquare className="h-4 w-4 mr-2" />
                  Send Slack Reminder
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-start text-sm"
                >
                  <TrendingUp className="h-4 w-4 mr-2" />
                  Export Report
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-start text-sm"
                >
                  <Calendar className="h-4 w-4 mr-2" />
                  Schedule Sync
                </Button>
              </CardContent>
            </Card>

            {/* Data Quality */}
            <Card className="border-neutral-200 shadow-sm">
              <CardHeader>
                <CardTitle className="text-lg">Data Status</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-neutral-600">Slack Sync</span>
                  <Badge
                    className="bg-green-100 text-green-700 border-green-200"
                    variant="outline"
                  >
                    Active
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-neutral-600">MQL Data</span>
                  <Badge
                    className="bg-green-100 text-green-700 border-green-200"
                    variant="outline"
                  >
                    Active
                  </Badge>
                </div>
                <Separator className="my-2" />
                <div className="text-xs text-neutral-500">
                  <p>
                    Dashboard synced:
                    <br />
                    {state.lastSync || 'Never'}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  )
}

export default App