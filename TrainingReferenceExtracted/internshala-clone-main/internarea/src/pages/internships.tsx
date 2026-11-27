import { useEffect, useState } from 'react';
import axios from 'axios';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function Internships() {
  const [list, setList] = useState<any[]>([]);
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';

  useEffect(() => {
    if (!token) return;
    axios
      .get(`${API}/internship`, { headers: { Authorization: `Bearer ${token}` } })
      .then(res => setList(res.data))
      .catch(() => setList([]));
  }, []);

  return (
    <div className="container mx-auto p-4 text-gray-900">
      <h1 className="text-3xl font-bold mb-6 text-gray-900">Internships</h1>
      {list.length === 0 && <p className="text-gray-700 text-lg">No internships available.</p>}
      <ul className="space-y-3">
        {list.map(item => (
          <li key={item._id} className="border border-gray-200 p-4 rounded-lg shadow-sm bg-white">
            <h2 className="font-bold text-xl text-gray-900">{item.title}</h2>
            <p className="text-gray-700 mt-1">{item.description}</p>
            <p className="text-sm text-gray-500 mt-2">Location: {item.location}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
