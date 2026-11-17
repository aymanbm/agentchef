import { CircleCheck } from 'lucide-react';

export function RecipeProgress({ steps, step }) {
  return <div className="step-list">{steps.map((item, index) => <div className={`step ${index < step ? 'complete' : ''} ${index === step ? 'current' : ''}`} key={`${item}-${index}`}><span className="step-number">{index < step ? <CircleCheck size={15} /> : String(index + 1).padStart(2, '0')}</span><span>{item}</span>{index === step && <span className="now">دابا</span>}</div>)}</div>;
}
