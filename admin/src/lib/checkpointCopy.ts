/** Etykiety i podpowiedzi dla pól punktu (kreator gry). */

export const CHECKPOINT_CLUES_INTRO =
  'Mieszkaniec może kupić do trzech podpowiedzi, zanim potwierdzi miejsce: (1) skrót nazwy, (2) cel na mapie lub pełna nazwa — wg „Odsłonięcie”, (3) dodatkowy tekst poniżej. Gość nie ma podpowiedzi — widzi cel od razu.';

export const CHECKPOINT_FIELDS = {
  place_name: {
    label: 'Nazwa miejsca',
    hint: 'Prawdziwa nazwa lokacji. Ukryta przed odsłonięciem; używana przy potwierdzeniu przez nazwę i do liczenia skrótu.',
  },
  clue_text: {
    label: 'Wskazówka na trasie',
    hint: 'Tekst dla mieszkańca szukającego miejsca (przed dotarciem). Nie zastępuje notatki ani podpowiedzi.',
  },
  story_text: {
    label: 'Notatka po punkcie',
    hint: 'Historie lub opis po zamknięciu zadań na tym miejscu (lub po ich pominięciu).',
  },
  extra_clue_text: {
    label: 'Trzecia podpowiedź — dodatkowy tekst',
    hint: 'Pokazuje się dopiero po podpowiedziach 1 i 2. Nie zmienia punktów odkrycia. Od tej chwili drużyna może pominąć nierozwiązane zadania (koszt: „Pomiń zadania” w punktacji gry).',
  },
  letter_mask: {
    label: 'Podpowiedź 1 — skrót nazwy',
    hint: 'Puste = system liczy skrót z nazwy miejsca (np. „Brama Starego Miasta” → „Br S M”). Własny tekst zastąpi automat.',
  },
  confirm_by: {
    label: 'Potwierdzenie miejsca',
    hint: 'Jak drużyna udowadnia, że dotarła: GPS w promieniu, wpisanie nazwy, lub dowolne z tych.',
  },
  reveal_as: {
    label: 'Podpowiedź 2 — co odsłonić',
    hint: '„Trasa”: współrzędne i promień na mapie. „Nazwa”: pełna nazwa miejsca. To samo widzi gość od wejścia w punkt.',
  },
} as const;

export const SCORING_FIELDS: Array<{
  key:
    | 'discovery_base'
    | 'task_base'
    | 'clue_1_cost'
    | 'clue_2_cost'
    | 'task_skip_cost';
  label: string;
  hint: string;
}> = [
  {
    key: 'discovery_base',
    label: 'Punkty za odkrycie miejsca',
    hint: 'Naliczane po poprawnym potwierdzeniu lokalizacji (przed zadaniami).',
  },
  {
    key: 'task_base',
    label: 'Punkty za zadanie',
    hint: 'Bazowa wartość za poprawne lub zaakceptowane zadanie.',
  },
  {
    key: 'clue_1_cost',
    label: 'Kara za podpowiedź 1 (skrót nazwy)',
    hint: 'Odejmowana od wyniku lokalnego, gdy mieszkaniec kupi pierwszą podpowiedź.',
  },
  {
    key: 'clue_2_cost',
    label: 'Kara za podpowiedź 2 (cel / nazwa)',
    hint: 'Koszt drugiej podpowiedzi — odsłonięcie na mapie albo pełna nazwa.',
  },
  {
    key: 'task_skip_cost',
    label: 'Kara za pominięcie zadań',
    hint: 'Stosowana po trzech podpowiedziach, gdy drużyna pomija resztę zadań na punkcie.',
  },
];