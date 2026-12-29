import { useSearchParams } from 'react-router-dom';
import { BookingForm } from '../components/BookingForm';

const FLOW_ALIASES = {
  'bungee-jump': 'bungee-jumping',
  'hotel-room-booking': 'room-booking',
  'bike-rental': 'scooty-rental',
};

export function BookPage() {
  const [params] = useSearchParams();
  const rawService = params.get('service') || params.get('flow') || '';
  const serviceSlug = FLOW_ALIASES[rawService] || rawService;
  const date = params.get('date') || '';
  const people = params.get('people') || '1';
  const option = params.get('option') || '';

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <BookingForm
        initialServiceSlug={serviceSlug}
        initialDate={date}
        initialPeople={people}
        initialOption={option}
      />
    </div>
  );
}
