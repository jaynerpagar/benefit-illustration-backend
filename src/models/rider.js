import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

const Rider = sequelize.define('Rider', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  annual_charge: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
    defaultValue: 0
  },
  growth_rate_modifier: {
    type: DataTypes.DECIMAL(5, 4),
    allowNull: false,
    defaultValue: 0
  },
  benefit_factor: {
    type: DataTypes.DECIMAL(5, 4),
    allowNull: false,
    defaultValue: 0
  }
}, {
  tableName: 'riders'
});

export default Rider;
export { Rider };
