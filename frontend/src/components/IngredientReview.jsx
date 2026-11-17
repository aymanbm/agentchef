import { Check, Plus, Sparkles, Trash2 } from 'lucide-react';

export function IngredientReview({ ingredients, setIngredients, onConfirm }) {
  function updateIngredient(index, field, value) {
    setIngredients((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, [field]: value } : item));
  }

  function addIngredient() {
    setIngredients((items) => [...items, { name: '', quantity: '', unit: '', confidence: null, note: 'أضفتيه يدوياً' }]);
  }

  return <section className="review-card card" dir="rtl"><div className="review-intro"><div className="review-icon"><Sparkles size={20} /></div><div><p className="eyebrow">تأكيد بشري · 01</p><h2>واش استخرجت جميع المكونات بشكل صحيح؟</h2><p>الذكاء الاصطناعي اقترح هاد المكونات من الصورة. راجعها مزيان قبل ما نحضّرو الوصفات.</p></div></div><div className="review-list">{ingredients.map((ingredient, index) => <div className="ingredient-row" key={index}><div className="confidence-dot" style={{ background: ingredient.confidence >= .85 ? '#9cbd72' : '#d69a63' }} /><input aria-label="اسم المكوّن" value={ingredient.name} onChange={(event) => updateIngredient(index, 'name', event.target.value)} placeholder="اسم المكوّن" /><input aria-label="الكمية" value={ingredient.quantity} onChange={(event) => updateIngredient(index, 'quantity', event.target.value)} placeholder="الكمية" /><input aria-label="الوحدة" value={ingredient.unit} onChange={(event) => updateIngredient(index, 'unit', event.target.value)} placeholder="الوحدة" /><span className="confidence-label">{ingredient.confidence ? `${Math.round(ingredient.confidence * 100)}% مطابقة` : 'يدوي'}</span><button className="icon-button" aria-label={`حذف ${ingredient.name}`} onClick={() => setIngredients((items) => items.filter((_, itemIndex) => itemIndex !== index))}><Trash2 size={16} /></button>{ingredient.note && <small className="ingredient-note">{ingredient.note}</small>}</div>)}</div><div className="review-actions"><button className="secondary" onClick={addIngredient}><Plus size={16} /> زيد مكوّناً ناقصاً</button><button className="primary" onClick={onConfirm}><Check size={17} /> نعم، اللائحة صحيحة</button></div></section>;
}
