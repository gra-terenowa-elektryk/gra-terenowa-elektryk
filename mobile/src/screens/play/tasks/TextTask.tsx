import { TextField } from '../../../components/TextField';

type TextTaskProps = {
  value: string;
  onChange: (value: string) => void;
};

export function TextTask({ value, onChange }: TextTaskProps) {
  return (
    <TextField label="Odpowiedź" value={value} onChangeText={onChange} />
  );
}
