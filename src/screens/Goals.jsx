import GoalHistory from '../components/GoalHistory.jsx';
import HourGoals from '../components/HourGoals.jsx';
import LongTermGoals from '../components/LongTermGoals.jsx';

export default function Goals() {
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-x-24 gap-y-14 px-gutter pt-6 pb-20 lg:grid-cols-2">
      <h1 className="sr-only">Goals</h1>
      <div>
        <HourGoals />
        <GoalHistory />
      </div>
      <LongTermGoals />
    </div>
  );
}
