import { useEffect, useState } from "react";
import './App.css'

function App() {
  const [backendStatus, setBackendStatus] = useState('Loading...')

  useEffect(() => {
    const apiUrl = import.meta.env.VITE_API_BASE_URL;

    fetch(`${apiUrl}/health`)
      .then(response => response.json())
      .then(data => setBackendStatus(data.status))
      .catch(error => {
        console.error("Fetch error: ", error);
        setBackendStatus('Error connecting to backend');
      })
  }, [])

  return (
    <div>
      <h1>EventPro</h1>
      <h2>Backend Status: {backendStatus}</h2>
    </div>
  )
}

export default App