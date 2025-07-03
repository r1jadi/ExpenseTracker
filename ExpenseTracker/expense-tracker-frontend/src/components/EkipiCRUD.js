import React, { useState, useEffect } from "react";
import axios from "axios";

const EkipiCRUD = () => {
  const [ekipet, setEkipet] = useState([]);
  const [formData, setFormData] = useState({ emriEkipit: "", numriPjesetareve: "", id_Gara: "" });
  const [editingEkipiId, setEditingEkipiId] = useState(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetchEkipet();
  }, []);

  const fetchEkipet = async () => {
    const token = localStorage.getItem("jwtToken");
    if (!token) {
      setMessage("Authentication required. Please log in.");
      return;
    }

    try {
      const response = await axios.get("https://localhost:7058/api/Ekipi", {
        headers: { Authorization: `Bearer ${token}` },
      });
      setEkipet(response.data?.$values || []);
    } catch (error) {
      console.error("Error fetching ekipet:", error.response?.data || error.message);
      setMessage("Failed to load ekipet.");
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");

    const token = localStorage.getItem("jwtToken");
    if (!token) {
      setMessage("Authentication required. Please log in.");
      return;
    }

    if (!formData.emriEkipit || !formData.numriPjesetareve || !formData.id_Gara) {
      alert("All fields are required.");
      return;
    }

    try {
      if (editingEkipiId) {
        await axios.put(`https://localhost:7058/api/Ekipi/${editingEkipiId}`, formData, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setMessage("Ekipi updated successfully!");
      } else {
        await axios.post("https://localhost:7058/api/Ekipi", formData, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setMessage("Ekipi added successfully!");
      }
      setFormData({ emriEkipit: "", numriPjesetareve: "", id_Gara: "" });
      setEditingEkipiId(null);
      fetchEkipet();
    } catch (error) {
      console.error("Error saving ekipi:", error.response?.data || error.message);
      setMessage("Failed to save ekipi.");
    }
  };

  const handleEdit = (ekipi) => {
    setEditingEkipiId(ekipi.ekipiID);
    setFormData({
      emriEkipit: ekipi.emriEkipit,
      numriPjesetareve: ekipi.numriPjesetareve,
      id_Gara: ekipi.id_Gara,
    });
  };

  const handleDelete = async (id) => {
    setMessage("");

    const token = localStorage.getItem("jwtToken");
    if (!token) {
      setMessage("Authentication required. Please log in.");
      return;
    }

    try {
      await axios.delete(`https://localhost:7058/api/Ekipi/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setMessage("Ekipi deleted successfully!");
      fetchEkipet();
    } catch (error) {
      console.error("Error deleting ekipi:", error.response?.data || error.message);
      setMessage("Failed to delete ekipi.");
    }
  };

  return (
    <div className="container mt-5">
      <h2 className="text-center">Ekipi Management</h2>
      {message && <div className="alert alert-info text-center">{message}</div>}
      <form onSubmit={handleSubmit} className="mb-4">
        <div className="row g-3">
          <div className="col-md-4">
            <input
              type="text"
              name="emriEkipit"
              value={formData.emriEkipit}
              onChange={handleChange}
              placeholder="Emri Ekipit"
              className="form-control"
              required
            />
          </div>
          <div className="col-md-4">
            <input
              type="number"
              name="numriPjesetareve"
              value={formData.numriPjesetareve}
              onChange={handleChange}
              placeholder="Numri Pjesetareve"
              className="form-control"
              required
            />
          </div>
          <div className="col-md-4">
            <input
              type="number"
              name="id_Gara"
              value={formData.id_Gara}
              onChange={handleChange}
              placeholder="ID Gara"
              className="form-control"
              required
            />
          </div>
          <div className="col-md-12">
            <button type="submit" className="btn btn-primary w-100">
              {editingEkipiId ? "Update Ekipi" : "Add Ekipi"}
            </button>
          </div>
        </div>
      </form>
      <table className="table table-striped table-bordered">
        <thead>
          <tr>
            <th>Ekipi ID</th>
            <th>Emri Ekipit</th>
            <th>Numri Pjesetareve</th>
            <th>ID Gara</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {ekipet.length > 0 ? (
            ekipet.map((ekipi) => (
              <tr key={ekipi.ekipiID}>
                <td>{ekipi.ekipiID}</td>
                <td>{ekipi.emriEkipit}</td>
                <td>{ekipi.numriPjesetareve}</td>
                <td>{ekipi.id_Gara}</td>
                <td>
                  <button className="btn btn-sm btn-warning me-2" onClick={() => handleEdit(ekipi)}>
                    Edit
                  </button>
                  <button className="btn btn-sm btn-danger" onClick={() => handleDelete(ekipi.ekipiID)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan="5" className="text-center">
                No ekipet found.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

export default EkipiCRUD;
