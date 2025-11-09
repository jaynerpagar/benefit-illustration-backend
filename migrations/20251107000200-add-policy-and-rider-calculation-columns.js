'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('policies', 'growth_rate', {
      type: Sequelize.DECIMAL(5, 4),
      allowNull: false,
      defaultValue: 0.04
    });

    await queryInterface.addColumn('policies', 'base_charge_rate', {
      type: Sequelize.DECIMAL(5, 4),
      allowNull: false,
      defaultValue: 0.02
    });

    await queryInterface.addColumn('policies', 'benefit_factor', {
      type: Sequelize.DECIMAL(5, 4),
      allowNull: false,
      defaultValue: 0.05
    });

    await queryInterface.addColumn('riders', 'annual_charge', {
      type: Sequelize.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0
    });

    await queryInterface.addColumn('riders', 'growth_rate_modifier', {
      type: Sequelize.DECIMAL(5, 4),
      allowNull: false,
      defaultValue: 0
    });

    await queryInterface.addColumn('riders', 'benefit_factor', {
      type: Sequelize.DECIMAL(5, 4),
      allowNull: false,
      defaultValue: 0
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('riders', 'benefit_factor');
    await queryInterface.removeColumn('riders', 'growth_rate_modifier');
    await queryInterface.removeColumn('riders', 'annual_charge');
    await queryInterface.removeColumn('policies', 'benefit_factor');
    await queryInterface.removeColumn('policies', 'base_charge_rate');
    await queryInterface.removeColumn('policies', 'growth_rate');
  }
};
