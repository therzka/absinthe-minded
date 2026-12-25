import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Bottle, Ingredient } from '../domain/schema';
import { newId } from '../domain/stock';
import { useBar } from './BarContext';
import { CATEGORY_LABEL } from './labels';

const NOT_LISTED = 'not-listed';
type Category = Ingredient['category'];
const CATEGORIES = Object.keys(CATEGORY_LABEL) as Category[];

/** Adds a bottle, or edits one. Saving a bottle that was only a guess confirms it. */
export function BottleSheet({ bottle, onClose }: { bottle: Bottle | null; onClose: () => void }) {
  const { data, addBottle, editBottle, deleteBottle } = useBar();
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(bottle?.name ?? '');
  const [ingredientId, setIngredientId] = useState(bottle?.ingredientId ?? '');
  const [category, setCategory] = useState<Category>('liqueur');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => { dialog.current?.showModal(); }, []);
  const close = () => dialog.current?.close();

  const save = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || !ingredientId) return;

    let ingredient: Ingredient | undefined;
    if (ingredientId === NOT_LISTED) {
      ingredient = {
        id: newId(trimmed, data.ingredients.map((i) => i.id)),
        name: trimmed, category, parentId: null, contains: [], mayContain: [], aliases: [], note: null,
      };
    }
    const kind = ingredient?.id ?? ingredientId;

    if (bottle) {
      editBottle(bottle, { name: trimmed, ingredientId: kind, needsReview: false, identification: 'owner' }, ingredient);
    } else {
      addBottle({
        id: newId(trimmed, data.bottles.map((b) => b.id)),
        name: trimmed, ingredientId: kind, brand: null, sizeMl: null, abv: null, fillPercent: null, fillSource: 'unknown',
        status: 'in-stock', useFirst: false, useInMixing: true, identification: 'owner', needsReview: false,
        reviewQuestion: null, notes: null, photo: null, addedOn: new Date().toLocaleDateString('en-CA'),
      }, ingredient);
    }
    close();
  };

  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby="bottle-sheet"
      onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}
    >
      <form className="sheet-form" onSubmit={save}>
        <div className="sheet-body">
          <h2 id="bottle-sheet">{bottle ? 'Edit bottle' : 'Add a bottle'}</h2>
          {bottle?.needsReview && (
            <p className="notice">{bottle.reviewQuestion ?? 'This bottle was identified from a photo.'} Saving confirms it.</p>
          )}
          <label className="field">
            <span>Name on the label</span>
            <input value={name} onChange={(e) => setName(e.target.value)} required autoComplete="off" />
          </label>
          <label className="field">
            <span>What is it?</span>
            <select value={ingredientId} onChange={(e) => setIngredientId(e.target.value)} required>
              <option value="" disabled>Choose one</option>
              <option value={NOT_LISTED}>Something not listed</option>
              {CATEGORIES.map((c) => (
                <optgroup key={c} label={CATEGORY_LABEL[c]}>
                  {data.ingredients.filter((i) => i.category === c).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          {ingredientId === NOT_LISTED && (
            <label className="field">
              <span>Which shelf does it belong on?</span>
              <select value={category} onChange={(e) => setCategory(e.target.value as Category)}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
              </select>
            </label>
          )}
          {bottle && (deleting ? (
            <div className="confirm" role="group" aria-label="Delete this bottle?">
              <p>Delete {bottle.name} for good? If you’ve just run out, mark it Out instead.</p>
              <button type="button" className="button" onClick={() => { deleteBottle(bottle); close(); }}>Delete</button>
              <button type="button" className="button" autoFocus onClick={() => setDeleting(false)}>Keep it</button>
            </div>
          ) : <button type="button" className="text-button" onClick={() => setDeleting(true)}>Delete this bottle</button>)}
        </div>
        <div className="sheet-actions">
          <button type="button" className="button" onClick={close}>Cancel</button>
          <button type="submit" className="button button-main">{bottle ? 'Save' : 'Add bottle'}</button>
        </div>
      </form>
    </dialog>
  );
}
