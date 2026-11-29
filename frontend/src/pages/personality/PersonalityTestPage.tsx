import { ArrowRight } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { isBackendError, type BackendError } from '../../api/errors';
import { submitPersonalityTest } from '../../api/personalityTest';
import {
  Button,
  Card,
  PersonalityTest,
  ProfileBars,
  type PersonalityQuestion,
} from '../../studymatch-ui';
import type { PersonalityProfileData } from '../../types/personalityProfile';
import { toPercentages } from './personalityScores';
import './PersonalityTestPage.css';

const QUESTION_COUNT = 20;

export interface PersonalityTestPageProps {
  onCompleted: () => void;
  // a way to Help while the test isn't done (#363)
  help?: ReactNode;
  // whose answers are kept until the test is sent, so going to Help and back doesn't lose them
  me?: number;
}

export function PersonalityTestPage({ onCompleted, help, me }: PersonalityTestPageProps) {
  const { t } = useTranslation();
  const [profile, setProfile] = useState<PersonalityProfileData | null>(null);
  const [kept] = useState(() => me === undefined ? undefined : keptAnswers(me));

  const questions: PersonalityQuestion[] = Array.from({ length: QUESTION_COUNT }, (_, index) => ({
    id: questionId(index),
    text: t(`personality.questions.${index + 1}`),
  }));

  async function submit(answers: Record<string, number>) {
    const answersInOrder = questions.map(question => answers[question.id] ?? null);
    try {
      setProfile(await submitPersonalityTest(answersInOrder));
      if (me !== undefined) keepAnswers(me, null);
    } catch (error) {
      throw isBackendError(error) ? withQuestionIds(error) : error;
    }
  }

  return (
    <main className="personality-page">
      {profile === null && help && <p className="personality-page__help">{help}</p>}
      {profile === null
        ? <PersonalityTest questions={questions} onSubmit={submit} initialAnswers={kept}
          onAnswersChange={me === undefined ? undefined : answers => keepAnswers(me, answers)} />
        : <PersonalityResult profile={profile} onContinue={onCompleted} />}
    </main>
  );
}

function PersonalityResult({ profile, onContinue }: { profile: PersonalityProfileData; onContinue: () => void }) {
  const { t } = useTranslation();
  return (
    <Card padding="lg" className="sm-pt">
      <div className="personality-page__profile">
        <h2 className="sm-title">{t('personality.yourProfile')}</h2>
        <ProfileBars values={toPercentages(profile)} />
        <p className="sm-caption">{t('personality.privacy')}</p>
        <Button size="lg" iconRight={ArrowRight} onClick={onContinue}>{t('personality.continue')}</Button>
      </div>
    </Card>
  );
}

// for this browser tab only, per student, so someone else logging in here doesn't get them. Storage can be off
// (private mode), and then the answers only last while the page is open
const keyOf = (me: number) => `studymatch.personality.${me}`;
function keptAnswers(me: number): Record<string, number> | undefined {
  try {
    const kept: unknown = JSON.parse(sessionStorage.getItem(keyOf(me)) ?? 'null');
    if (kept === null || typeof kept !== 'object') return undefined;
    return Object.fromEntries(Object.entries(kept).filter((entry): entry is [string, number] => typeof entry[1] === 'number'));
  } catch {
    return undefined;
  }
}
function keepAnswers(me: number, answers: Record<string, number> | null) {
  try {
    if (answers === null) sessionStorage.removeItem(keyOf(me));
    else sessionStorage.setItem(keyOf(me), JSON.stringify(answers));
  } catch {
    // nothing to do: they stay on screen
  }
}

function questionId(index: number) {
  return `q${index + 1}`;
}

function withQuestionIds(error: BackendError): BackendError {
  return {
    ...error,
    fieldErrors: error.fieldErrors?.map(fieldError => {
      const position = /^answers\[(\d+)\]$/.exec(fieldError.field);
      return position === null ? fieldError : { ...fieldError, field: questionId(Number(position[1])) };
    }),
  };
}
