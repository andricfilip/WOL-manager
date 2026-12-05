export interface RoomsSettings {
  enable_rooms: boolean;
  rooms_default_view: 'list' | 'plan';
  rooms_allow_view_switch: boolean;
}

export interface RoomComputer {
  id: number;
  name: string;
  status: 'online' | 'offline' | 'unknown' | string;
  os_type: string;
  os_detected?: string | null;
  os_confidence?: number;
  os_detected_at?: string | null;
  room_id?: number | null;
  room_name?: string | null;
  room_x: number | null;
  room_y: number | null;
  assigned_users: { id: number; username: string }[];
  can_control: boolean;
  is_assigned: boolean;
  ip_address?: string | null;
  mac_address?: string | null;
  description?: string | null;
  last_wol?: string | null;
  last_shutdown?: string | null;
  last_checked?: string | null;
  has_ssh?: boolean;
  ssh_auto_login?: boolean;
  role?: string | null;
}

export interface RoomSummary {
  id: number;
  name: string;
  building: string;
  floor: string;
  description: string;
  grid_cols: number;
  grid_rows: number;
  visibility: 'all' | 'assigned' | 'hidden';
  total_computers: number;
  online_computers: number;
  computers: {
    id: number;
    name: string;
    status: string;
    os_type: string;
    os_detected?: string | null;
    room_x: number | null;
    room_y: number | null;
  }[];
}

export interface RoomDetailData {
  room: RoomSummary;
  computers: RoomComputer[];
  unplaced: RoomComputer[];
  available?: RoomComputer[];
  unassigned?: RoomComputer[];
  settings: RoomsSettings;
}

export interface RoomFormData {
  name: string;
  building: string;
  floor: string;
  description: string;
  grid_cols: number;
  grid_rows: number;
  visibility: 'all' | 'assigned' | 'hidden';
}

export interface RoomLayoutPlacement {
  computer_id: number;
  x: number;
  y: number;
}

export interface RoomActionResult {
  id: number;
  name: string;
  success: boolean;
  message: string;
}
