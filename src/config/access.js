// Which pages an account may open. The menu hides the others, but their address could still be typed in:
// a client could read the salaries of the staff that way.
const SHARED = ['notifications', 'profile'];
const ACADEMIC = ['academic', 'courses', 'subjects', 'assignments', 'classes', 'sections', 'exams', 'timetable', 'results', 'notices', 'dept-notices'];
const ROOMS = ['rooms', 'front-desk', 'housekeeping'];

const isCollege = org => /college|education/i.test(org?.type || '');
export const worksWithRooms = user => /front desk|receptionist|housekeeping/i.test(`${user?.department} ${user?.designation}`);

export function homePage(user, org) {
  switch (user?.role) {
    case 'PLATFORM_OWNER': return 'platform-dashboard';
    case 'DEPARTMENT_MANAGER': return 'department-dashboard';
    case 'STAFF': return worksWithRooms(user) ? 'dashboard' : 'staff-dashboard';
    case 'END_USER': return isCollege(org) ? 'dashboard' : 'user-dashboard';
    default: return 'dashboard';
  }
}

export function canOpen(page, user, org) {
  const allowed = {
    STUDENT: ['dashboard', 'attendance', 'ai-assistant', ...ACADEMIC],
    END_USER: isCollege(org) ? ['dashboard', 'attendance', 'ai-assistant', ...ACADEMIC] : ['user-dashboard'],
    STAFF: ['staff-dashboard', 'tasks', 'dept-tasks', 'knowledge-base', 'dept-docs', 'attendance', ...(worksWithRooms(user) ? ['dashboard', 'ai-assistant', ...ROOMS] : [])],
    FACULTY: ['dashboard', 'students', 'attendance', 'ai-assistant', 'tasks', 'knowledge-base', ...ACADEMIC],
    HOD: ['dashboard', 'college-dashboard', 'my-department', 'department', 'employees', 'faculty', 'students', 'attendance', 'tasks', 'dept-tasks', 'knowledge-base', 'dept-docs', 'reports', 'analytics', 'finance', 'ai-assistant', 'settings', ...ACADEMIC],
    DEPARTMENT_MANAGER: ['department-dashboard', 'sales', 'tasks', 'analytics', 'ai-assistant', 'knowledge-base', 'attendance']
  }[user?.role];
  if (user?.role === 'PLATFORM_OWNER') return true;
  if (!allowed) return page !== 'platform-dashboard';
  return allowed.includes(page) || SHARED.includes(page);
}
