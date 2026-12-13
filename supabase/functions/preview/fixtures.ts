// A valid answer from Claude, as the schema asks for it, for the preview tests.
export const answer = (over: Record<string, unknown> = {}) => ({
  type: 'landing', lang: 'en', palette: 'p4', fonts: 'f3', icon: 'activity',
  business: 'Flow Pilates', headline: 'Pilates by the sea in Haifa', sub: 'Small reformer classes on Carmel Beach, booked online.',
  cta: 'Book a class', badge: 'Haifa',
  items: [
    { title: 'Reformer', text: 'Eight machines, one teacher.', icon: 'activity' },
    { title: 'Timetable', text: 'Morning and evening classes.', icon: 'calendar' },
    { title: 'Small groups', text: 'Never more than eight.', icon: 'users' },
  ],
  ...over,
});
