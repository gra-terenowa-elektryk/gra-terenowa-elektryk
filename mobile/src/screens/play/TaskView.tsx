import { StyleSheet, Text, View } from 'react-native';
import { AppIcon } from '../../components/AppIcon';
import { Card } from '../../components/Card';
import type { GamePackStep } from '../../game/types';
import type { AppIconName } from '../../theme/appIcons';
import { colors, fonts, playColors, radius, space, typography } from '../../theme/tokens';
import { ChoiceTask } from './tasks/ChoiceTask';
import { GpsTask } from './tasks/GpsTask';
import { MatchingTask } from './tasks/MatchingTask';
import { PhotoTask } from './tasks/PhotoTask';
import { TextTask } from './tasks/TextTask';

type TaskViewProps = {
  task: GamePackStep['tasks'][number];
  taskAnswer: string;
  onTaskAnswer: (value: string) => void;
  selectedOption: string | null;
  selectedMulti: string[];
  onToggleOption: (id: string, multiple: boolean) => void;
  matchRights: Record<string, string>;
  onMatch: (id: string, right: string) => void;
  busy: boolean;
  onGallery: () => void;
};

export function TaskView({
  task,
  taskAnswer,
  onTaskAnswer,
  selectedOption,
  selectedMulti,
  onToggleOption,
  matchRights,
  onMatch,
  busy,
  onGallery,
}: TaskViewProps) {
  const kind = taskKind(task.task_type);
  return (
    <View style={styles.stack}>
      <Card>
        <View style={styles.kind}>
          <AppIcon name={kind.icon} size={24} color={colors.forest} />
          <Text style={styles.kindLabel}>{kind.label}</Text>
        </View>
        <Text style={styles.sectionTitle}>{task.prompt}</Text>
        {renderTaskBody({
          task,
          taskAnswer,
          onTaskAnswer,
          selectedOption,
          selectedMulti,
          onToggleOption,
          matchRights,
          onMatch,
          busy,
          onGallery,
        })}
      </Card>
    </View>
  );
}

function taskKind(taskType: string): { icon: AppIconName; label: string } {
  switch (taskType) {
    case 'text_input':
      return { icon: 'form-textbox', label: 'Napisz' };
    case 'single_choice':
      return { icon: 'radiobox-marked', label: 'Wybierz jedną' };
    case 'multi_choice':
      return { icon: 'checkbox-multiple-marked', label: 'Wybierz kilka' };
    case 'matching':
      return { icon: 'set-split', label: 'Połącz' };
    case 'photo_upload':
      return { icon: 'camera', label: 'Zdjęcie' };
    case 'gps_only':
      return { icon: 'crosshairs-gps', label: 'Miejsce' };
    default:
      return { icon: 'help-circle', label: 'Zadanie' };
  }
}

function renderTaskBody(props: TaskViewProps) {
  const { task } = props;
  switch (task.task_type) {
    case 'text_input':
      return <TextTask value={props.taskAnswer} onChange={props.onTaskAnswer} />;
    case 'single_choice':
      return (
        <ChoiceTask
          options={
            (task.task_config.options as { id: string; label: string }[]) ?? []
          }
          selectedIds={props.selectedOption ? [props.selectedOption] : []}
          onToggle={(id) => props.onToggleOption(id, false)}
        />
      );
    case 'multi_choice':
      return (
        <ChoiceTask
          options={
            (task.task_config.options as { id: string; label: string }[]) ?? []
          }
          selectedIds={props.selectedMulti}
          onToggle={(id) => props.onToggleOption(id, true)}
        />
      );
    case 'matching':
      return (
        <MatchingTask
          pairs={
            (task.task_config.pairs as {
              id: string;
              left: string;
              right: string;
            }[]) ?? []
          }
          matchRights={props.matchRights}
          onSelect={props.onMatch}
        />
      );
    case 'photo_upload':
      return (
        <PhotoTask
          hint={
            typeof task.task_config.hint === 'string'
              ? String(task.task_config.hint).trim()
              : undefined
          }
          allowGallery={task.task_config.allow_gallery !== false}
          busy={props.busy}
          onGallery={props.onGallery}
        />
      );
    case 'gps_only':
      return <GpsTask />;
    default:
      return (
        <Text style={styles.muted}>
          Ten typ zadania nie jest jeszcze obsługiwany w aplikacji.
        </Text>
      );
  }
}

const styles = StyleSheet.create({
  stack: { gap: space[200] },
  kind: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[100],
    paddingVertical: space[50],
    paddingLeft: space[50],
    paddingRight: space[150],
    borderRadius: radius.sheet,
    backgroundColor: playColors.sunSoft,
  },
  kindLabel: {
    color: colors.forest,
    fontSize: typography.label,
    fontFamily: fonts.sansSemi,
  },
  sectionTitle: {
    fontSize: typography.subtitle,
    fontFamily: fonts.sansBold,
    color: colors.forest,
  },
  muted: {
    color: colors.forestMuted,
    fontSize: typography.label,
    fontFamily: fonts.sans,
  },
});
