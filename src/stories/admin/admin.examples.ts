export const exampleAdminEvents = [
  {
    event_id: '1',
    name: 'NixOS 2026 Annual Meetup',
    type: 'official',
    thumbnail: '',
    start_time: '2026-04-15T09:00:00Z',
    end_time: '2026-04-15T18:00:00Z',
    join_count: 150,
    checkin_count: 120,
    enable_kyc: true,
  },
  {
    event_id: '2',
    name: 'Nix Flakes 学习小组',
    type: 'party',
    thumbnail: '',
    start_time: '2026-04-20T14:00:00Z',
    end_time: '2026-04-20T17:00:00Z',
    join_count: 30,
    checkin_count: 0,
    enable_kyc: false,
  },
];

export const exampleAttendance = [
  {
    user_id: '1',
    username: 'alice',
    nickname: 'Alice',
    avatar: '',
    kyc_type: 'id_card',
    kyc_info: null,
    joined_at: '2026-04-10T10:00:00Z',
    checked_in_at: '2026-04-15T09:15:00Z',
  },
  {
    user_id: '2',
    username: 'bob',
    nickname: 'Bob',
    avatar: '',
    kyc_type: null,
    kyc_info: null,
    joined_at: '2026-04-12T08:00:00Z',
    checked_in_at: null,
  },
];

export const exampleAgendas = [
  {
    agenda_id: '1',
    attendance_id: 'a1',
    name: 'Nix 在生产环境的实践',
    description: 'Tk5peA==',
    status: 'approved',
    start_time: '2026-04-15T10:00:00Z',
    end_time: '2026-04-15T10:30:00Z',
    user_profile: {
      nickname: 'Alice',
      username: 'alice',
      user_id: '1',
    },
  },
  {
    agenda_id: '2',
    attendance_id: 'a2',
    name: 'Flakes 最佳实践分享',
    description: 'Rmxha2Vz',
    status: 'pending',
    start_time: '',
    end_time: '',
    user_profile: {
      nickname: 'Bob',
      username: 'bob',
      user_id: '2',
    },
  },
  {
    agenda_id: '3',
    attendance_id: 'a3',
    name: '被驳回的提案',
    description: '',
    status: 'rejected',
    start_time: '',
    end_time: '',
    user_profile: {
      nickname: 'Charlie',
      username: 'charlie',
      user_id: '3',
    },
  },
];

export const exampleUsers = [
  {
    user_id: '1',
    username: 'admin',
    nickname: 'Admin',
    email: 'admin@nixos.cn',
    avatar: '',
    permission_level: 50,
  },
  {
    user_id: '2',
    username: 'moderator',
    nickname: 'Mod',
    email: 'mod@nixos.cn',
    avatar: '',
    permission_level: 40,
  },
  {
    user_id: '3',
    username: 'alice',
    nickname: 'Alice',
    email: 'alice@example.com',
    avatar: '',
    permission_level: 10,
  },
];

export const exampleGlobalStats = {
  total_users: 500,
  permission_distribution: [
    { level: 0, count: 5 },
    { level: 5, count: 10 },
    { level: 10, count: 400 },
    { level: 15, count: 30 },
    { level: 20, count: 10 },
    { level: 30, count: 20 },
    { level: 40, count: 4 },
    { level: 50, count: 1 },
  ],
  event_comparison: [
    { name: 'NixOS 2026 Meetup', join_count: 150, checkin_count: 120 },
    { name: 'Flakes 学习小组', join_count: 30, checkin_count: 25 },
  ],
};

export const exampleEventStats = {
  join_count: 150,
  checkin_count: 120,
  checkin_rate: 0.8,
  kyc_pass_rate: 0.95,
  agenda_count: 12,
};
