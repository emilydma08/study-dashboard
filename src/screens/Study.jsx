import { memo } from 'react';
import Clock from '../components/Clock.jsx';
import GoalPicker from '../components/GoalPicker.jsx';
import Tasks from '../components/Tasks.jsx';
import TimerPanel from '../components/TimerPanel.jsx';
import WeekProgress from '../components/WeekProgress.jsx';

// memo: dragging the video's edge changes the size many times a second, and none
// of this needs to be worked out again. CSS does the rearranging.
export default memo(function Study() {
  return (
    <div className="study-pane flex-1">
      <h1 className="sr-only">Study</h1>
      <div className="study-layout">
        <Clock />
        <TimerPanel />
        <Tasks />
        <WeekProgress />
        <GoalPicker />
      </div>
    </div>
  );
});
