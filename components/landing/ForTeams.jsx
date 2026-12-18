import Link from 'next/link';
import { ArrowRight, Building2, Headphones } from 'lucide-react';

const audiences = [
  {
    id: 'interviewer', title: 'For interviewers', Icon: Headphones, action: 'Join as an interviewer',
    text: 'Offer mock interviews in your specialty. Set your rates, publish open slots and manage bookings in one place.',
  },
  {
    id: 'company', title: 'For companies', Icon: Building2, action: 'Create a company account',
    text: 'Post open roles, review applications and keep track of the candidates you want to interview.',
  },
];

export function ForTeams({ user }) {
  return (
    <div className="wrap team-grid">
      {audiences.map(({ id, title, Icon, text, action }) => {
        const member = user?.accountType === id;
        return (
          <section key={id} id={id === 'company' ? 'for-companies' : 'for-interviewers'} aria-labelledby={id + '-title'}>
            <Icon size={30} aria-hidden="true" />
            <h2 id={id + '-title'}>{title}</h2>
            <p>{text}</p>
            <Link href={member ? '/' + id : '/signup?type=' + id}>
              {member ? 'Open ' + id + ' dashboard' : action} <ArrowRight size={17} />
            </Link>
          </section>
        );
      })}
    </div>
  );
}
