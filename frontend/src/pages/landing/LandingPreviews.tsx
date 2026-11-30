import { useTranslation } from 'react-i18next';

const teams = [
  [['Marta Alves', 'lavender'], ['Tomás Silva', 'rose'], ['Lara Costa', 'mint'], ['Rui Nunes', 'yellow']],
  [['Ana Faria', 'mint'], ['Paulo Mendes', 'lavender'], ['Sara Rocha', 'yellow'], ['Nuno Gil', 'rose']],
  [['Inês Brito', 'yellow'], ['Júlia Lima', 'mint'], ['Duarte Melo', 'rose'], ['Clara Vaz', 'lavender']],
] as const;

function Initials({ name, tone }: { name: string; tone: string }) {
  return <span className={`landing-initials landing-initials--${tone}`} aria-hidden="true">
    {name.split(' ').map(part => part[0]).join('')}
  </span>;
}

export function WorkspacePreview() {
  const { t } = useTranslation();
  return (
    <figure className="landing-workspace landing-panel" aria-label={t('landing.preview.workspace')}>
      <figcaption className="landing-workspace__chrome">
        <span aria-hidden="true" className="landing-workspace__dots"><i /><i /><i /></span>
        {t('landing.preview.workspace')}
      </figcaption>
      <div className="landing-workspace__body">
        <ul className="landing-workspace__sidebar">
          {['home', 'students', 'subjects', 'availability', 'chats'].map((key) => (
            <li key={key} className={key === 'subjects' ? 'is-selected' : undefined}>{t(`landing.preview.sidebar.${key}`)}</li>
          ))}
        </ul>
        <div className="landing-workspace__main">
          <div className="landing-workspace__trail">{t('landing.preview.project')}</div>
          <div className="landing-workspace__heading">
            <strong>{t('landing.nav.groups')}</strong>
            <span className="landing-preview-tag landing-preview-tag--draft">{t('landing.preview.draft')} · {t('landing.preview.classSize')}</span>
          </div>
          <div className="landing-teams">
            {teams.map((team, index) => (
              <article className="landing-team" key={team[0][0]}>
                <h3>{t('landing.preview.group', { number: index + 1 })}</h3>
                <p>{t(`landing.preview.groups.${index + 1}`)}</p>
                <ul>
                  {team.map(([name, tone], member) => (
                    <li key={name}><Initials name={name} tone={tone} /><span>{name}</span>
                      <small>{t(`landing.preview.member.${member === 0 ? 'organiser' : member === 1 ? 'ideas' : 'team'}`)}</small>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </div>
    </figure>
  );
}

export function GroupsPreview() {
  const { t } = useTranslation();
  return (
    <div className="landing-panel landing-table">
      <div className="landing-table__head"><span>{t('landing.preview.teamProject')} · {t('landing.preview.draft')}</span><span>{t('landing.preview.groupCount')}</span></div>
      <ul>
        {[1, 2, 3].map(number => (
          <li key={number}><i className={number === 3 ? 'landing-status is-warning' : 'landing-status'} aria-hidden="true" />
            <span>{t('landing.preview.group', { number })} · {t(`landing.preview.groups.${number}`)}</span>
            <span className="landing-preview-tag">{t(number === 3 ? 'landing.preview.review' : 'landing.preview.ready')}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RoomsPreview() {
  const { t } = useTranslation();
  return (
    <div className="landing-panel landing-table">
      <div className="landing-table__head"><span>{t('landing.preview.upcoming')}</span><span>{t('home.thisWeek')}</span></div>
      <ul>
        {['18:00', '17:30', '19:00', '10:00'].map((time, index) => (
          <li key={time}><small>{time}</small><span>{t(`landing.preview.rooms.${index + 1}`)}</span>
            <span className={index === 0 ? 'landing-preview-tag landing-preview-tag--violet' : 'landing-preview-tag'}>
              {t(index === 2 ? 'landing.preview.full' : 'landing.preview.available')}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function GradesPreview() {
  const { t } = useTranslation();
  return (
    <div className="landing-panel landing-table">
      <div className="landing-table__head"><span>{t('landing.preview.programming')} · 2026/2027</span><span>{t('landing.preview.inProgress')}</span></div>
      <ul>
        {['20%', '40%', '40%'].map((weight, index) => (
          <li key={index}><span className="landing-table__label">{t(`landing.preview.grades.${index + 1}`)}</span>
            <small>{weight}</small><span className="landing-grade">{index === 0 ? t('landing.preview.exampleGrade') : '–'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AttendancePreview() {
  const { t } = useTranslation();
  return (
    <div className="landing-panel landing-table">
      <div className="landing-table__head"><span>{t('landing.preview.programming')} · T1</span><span>{t('landing.preview.attendance')}</span></div>
      <ul>
        {teams[0].slice(0, 3).map(([name, tone], index) => (
          <li key={name}><Initials name={name} tone={tone} /><span>{name}</span>
            <span className={index === 1 ? 'landing-preview-tag landing-preview-tag--absent' : 'landing-preview-tag'}>
              {t(index === 1 ? 'landing.preview.absent' : 'landing.preview.present')}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
