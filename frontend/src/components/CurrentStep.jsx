import { CircleCheck, Timer } from 'lucide-react';

export function CurrentStep({ stepName, step, onDone, onTimer }) {
  return <div className="card current-step" dir="rtl"><div className="panel-heading"><div><p className="eyebrow">المرحلة الحالية</p><h2>{stepName}</h2></div><span className="step-badge">{String(step + 1).padStart(2, '0')}</span></div><p className="instruction-text">{stepName}</p><div className="action-row"><button className="primary" onClick={onDone}><CircleCheck size={17} /> ساليت، للمرحلة الجاية</button><button className="secondary" onClick={onTimer}><Timer size={17} /> مؤقّت 5 دقايق</button></div></div>;
}
