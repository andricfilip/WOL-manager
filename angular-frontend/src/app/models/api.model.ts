export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
}

export interface DashboardData {
  computers: DashboardComputer[];
  groups: DashboardGroup[];
  user_roles: { [computerId: string]: string };
  enable_groups: boolean;
  enable_search: boolean;
  is_admin: boolean;
  user: {
    id: number;
    username: string;
    is_admin: boolean;
    can_view_groups: boolean;
  };
}

export interface DashboardComputer {
  id: number;
  name: string;
  mac_address: string;
  ip_address: string;
  description: string;
  status: string;
  os_type: string;
  os_detected?: string | null;
  os_confidence?: number;
  os_detected_at?: string | null;
  has_ssh: boolean;
  ssh_auto_login: boolean;
  last_wol: string | null;
  last_shutdown: string | null;
  last_checked: string | null;
  group_ids: number[];
  role: string;
}

export interface DashboardGroup {
  id: number;
  name: string;
  description: string;
  color: string;
  icon: string;
  allow_wake: boolean;
  allow_shutdown: boolean;
  computer_ids: number[];
}

export interface HistoryData {
  wol_logs: WolLogEntry[];
  shutdown_logs: ShutdownLogEntry[];
  audit_logs: AuditLogEntry[];
}

export interface WolLogEntry {
  id: number;
  computer_name: string;
  username: string;
  timestamp: string;
  status: string;
}

export interface ShutdownLogEntry {
  id: number;
  computer_name: string;
  username: string;
  timestamp: string;
  status: string;
  error_message: string | null;
}

export interface AuditLogEntry {
  id: number;
  action: string;
  username: string;
  resource_type: string;
  resource_id: number;
  status: string;
  details: string;
  timestamp: string;
  ip_address: string;
}

export interface StatsSummary {
  total: number;
  online: number;
  offline: number;
  unknown: number;
  avg_uptime: number;
  online_hours: number;
  wol_count: number;
  shutdown_count: number;
  shutdown_failed_count: number;
  shutdown_success_rate: number;
  previous?: Omit<StatsSummary, 'previous'>;
}

export interface RoomBreakdown {
  room_id: number | null;
  room_name: string;
  total: number;
  online: number;
  avg_uptime: number;
  wol: number;
  shutdown: number;
}

export interface HourlyActivity {
  wol: number[][];
  shutdown: number[][];
}

export interface StatisticsResponse {
  success: boolean;
  message?: string;
  stats: StatEntry[];
  activity: ActivityPoint[];
  hourly?: HourlyActivity;
  summary?: StatsSummary;
  room_breakdown?: RoomBreakdown[];
  days: number;
  room_id?: number | null;
  rooms?: { id: number; name: string; building: string; floor: string }[];
}

export interface ActivityPoint {
  date: string;
  wol: number;
  shutdown: number;
}

export interface StatEntry {
  id: number;
  name: string;
  room_id?: number | null;
  room_name?: string | null;
  os_type: string;
  os_detected?: string | null;
  current_status: string;
  uptime_pct: number;
  online_hours: number;
  wol_count: number;
  shutdown_count: number;
  shutdown_failed_count?: number;
  last_checked?: string | null;
  timeline: { time: string; status: string }[];
}
